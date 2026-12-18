// Slack integration (R28, backend slack-docs.md): pure helpers for Settings > Integrations > Slack and the page Slack
// sends the browser back to. The backend talks to Slack, keeps the secrets and decides what is posted; these only
// keep the connect attempt, word the settings and build the switches' request.

// at most this many connected channels per project, broken ones included (§1, 409 SLACK_CHANNEL_LIMIT_REACHED)
export const MAX_SLACK_CHANNELS = 5;

// the frontend route Slack sends the browser back to (the redirect registered in the Slack app, §9)
export const SLACK_CALLBACK_PATH = "/integrations/slack/callback";

// where the connect attempt is kept between leaving for Slack and coming back (§7.2 step 1)
export const SLACK_CONNECT_KEY = "sprintory.slackConnect";

export const SLACK_TEXTS = {
  notConfigured: "Slack is not configured on this server, so channels can't be added or tested, and file synchronization can't be turned on.",
  audience: "Everyone in this Slack channel will see these updates, even if they are not members of this project.",
  // asked before file sync is turned on (§12.1): a copy in Slack can't be taken back
  fileSyncWarning:
    "New project files, including their contents, will be copied to this Slack channel. Everyone who can access the channel may see or download them, even without Sprintory access. Turning this off or deleting a file in Sprintory does not remove copies already shared in Slack.",
  stateMismatch: "The Slack sign-in could not be verified. Nothing was connected. Try again.",
  cancelled: "Connecting Slack was cancelled. Nothing was connected.",
  refused: "Slack couldn't connect the channel. Nothing was connected. Try again.",
};

// our own texts by error code (errorMessage overrides). null: the backend's message, because CONFLICT here is a
// read-only project, not a name already in use
export const SLACK_MESSAGES = {
  CONFLICT: null,
  RESOURCE_NOT_FOUND: "This channel is no longer connected.",
};
export const SLACK_CALLBACK_MESSAGES = {
  CONFLICT: null,
  INVALID_TOKEN: "This Slack sign-in expired or was already used. Add the channel again.",
};

// ---- the connect attempt ----

// where the callback page may go back to: a page of a workspace in this app, never another site
const LOCAL_RETURN = /^\/workspaces\/[^\\\s]+$/;

// saves { state, projectId, returnTo } before leaving for Slack; `state` is the backend's, `storage` is
// sessionStorage in the app
export const saveSlackAttempt = (storage, { state, projectId, returnTo }) =>
  storage.setItem(SLACK_CONNECT_KEY, JSON.stringify({ state, projectId, returnTo }));

// the saved attempt when Slack's `state` matches it, else null. An old one isn't refused here: the backend knows
// when a state expires (10 minutes) and says so, and the page can still offer the way back to the project
export const readSlackAttempt = (storage, state) => {
  let saved;
  try {
    saved = JSON.parse(storage.getItem(SLACK_CONNECT_KEY) ?? "null");
  } catch {
    return null;
  }
  if (!saved || !state || saved.state !== state || !Number.isInteger(saved.projectId)) return null;
  return { state, projectId: saved.projectId, returnTo: LOCAL_RETURN.test(saved.returnTo ?? "") ? saved.returnTo : "/" };
};

export const clearSlackAttempt = (storage) => storage.removeItem(SLACK_CONNECT_KEY);

// ---- the event switches (§4) ----

export const SLACK_SWITCHES = [
  {
    field: "sprintEvents",
    label: "Sprint events",
    description: "A sprint starts, is completed or cancelled, and once a day while it is overdue.",
    scrumOnly: true,
  },
  {
    field: "taskDone",
    label: "Task done",
    description: "A task moves to Done, also when a merged pull request moves it.",
  },
  {
    field: "projectLifecycle",
    label: "Project lifecycle",
    description: "The project is completed, reopened, archived or restored.",
  },
  {
    field: "taskCreatedAssigned",
    label: "Task created and assigned",
    description: "A task is created, or assigned to someone later.",
  },
  {
    field: "includeSubtasks",
    label: "Include subtasks",
    description: "Post the two kinds of task updates for subtasks too.",
  },
];

// the switches a project shows: a Kanban project has no sprints
export const slackSwitchesFor = (template) => SLACK_SWITCHES.filter(({ scrumOnly }) => !scrumOnly || template === "SCRUM");

// the PATCH body: all event switches with one change, the one a Kanban project doesn't show included (§3.5).
// `fileSync` goes along only when the backend sent it: left out it stays as it is, and null is refused
export const slackSwitchRequest = (channel, change = {}) => {
  const values = { ...channel, ...change };
  const request = Object.fromEntries(SLACK_SWITCHES.map(({ field }) => [field, Boolean(values[field])]));
  return hasFileSync(channel) ? { ...request, fileSync: Boolean(values.fileSync) } : request;
};

// the audit log's one value for all switches, "SlackSwitches[sprintEvents=true, taskDone=false, ...]", as the ones that
// are on: "File synchronization, Sprint events", "None"; any other text stays as it is. File sync comes first: the table
// cuts long values, and who started sharing files must never be cut off. The word in front is a Java class name, which
// the backend already renamed once (from "Switches"), so any name ending in it counts
export const slackSwitchesText = (value) => {
  if (!/^\w*Switches\[.*\]$/.test(value)) return value;
  const on = [SLACK_FILE_SWITCH, ...SLACK_SWITCHES].filter(({ field }) => value.includes(`${field}=true`)).map(({ label }) => label);
  return on.join(", ") || "None";
};

// ---- channels ----

export const needsReconnecting = (channel) => channel?.status === "NEEDS_RECONNECTING";

// ---- file synchronization (§12) ----

// whether Slack takes files for a channel; apart from `status`, which is about messages. Only READY can be turned on
export const FILE_SYNC_STATUS = {
  READY: "READY",
  REAUTH_REQUIRED: "REAUTH_REQUIRED", // no key for files yet (connected before file sync), or Slack revoked it
  CHANNEL_ACCESS_REQUIRED: "CHANNEL_ACCESS_REQUIRED", // the app isn't in the channel, or the channel takes no files
};

// the sixth switch, apart from SLACK_SWITCHES: it shares whole files instead of messages, so turning it on asks first
export const SLACK_FILE_SWITCH = {
  field: "fileSync",
  label: "File synchronization",
  description: "Each new project file is copied to the channel. Files already in the project aren't sent.",
};

// a backend from before file sync doesn't send the switch
export const hasFileSync = (channel) => typeof channel?.fileSync === "boolean";

// turning it on needs a working connection that takes files; turning it off is always allowed
export const canTurnOnFileSync = (channel, configured) =>
  Boolean(configured) && hasFileSync(channel) && !needsReconnecting(channel) && channel.fileSyncStatus === FILE_SYNC_STATUS.READY;

// why Slack takes no files for a channel and what to do about it (§12.2), { severity, text }: a warning when file sync
// is on, because files are being missed, else only how to make it available. Null when there is nothing to fix, and for
// a connection that is broken altogether: its own warning already asks to reconnect, which repairs both
export const fileSyncNotice = (channel) => {
  if (!hasFileSync(channel) || needsReconnecting(channel) || channel.fileSyncStatus === FILE_SYNC_STATUS.READY) return null;
  const fix =
    channel.fileSyncStatus === FILE_SYNC_STATUS.CHANNEL_ACCESS_REQUIRED
      ? "In Slack, add the Sprintory app to this channel and check that files are allowed there. Then reconnect it here."
      : "Reconnect this channel to give Sprintory permission to send files.";
  return channel.fileSync
    ? { severity: "warning", text: `New project files aren't copied to this channel, and won't be sent later. ${fix}` }
    : { severity: "info", text: `File synchronization isn't available for this channel yet. ${fix}` };
};

// the channels a new project file is copied to right now: one whose files Slack refuses gets nothing, not even later
export const fileSharingChannels = (settings) =>
  settings?.configured
    ? settings.channels.filter((channel) => channel.fileSync === true && canTurnOnFileSync(channel, true))
    : [];

// what someone who uploads a project file should know first (§12.1), or "" when it goes nowhere else. Channels of
// several Slack workspaces can have the same name, so then each one says whose it is
export const fileSharingText = (settings) => {
  const channels = fileSharingChannels(settings);
  if (channels.length === 0) return "";
  const severalTeams = new Set(channels.map(({ teamId }) => teamId)).size > 1;
  const names = channels.map(({ channelName, teamName }) => (severalTeams ? `${channelName} (${teamName})` : channelName));
  return `New files are also copied to ${new Intl.ListFormat("en").format(names)} in Slack. Everyone there can open them, even without access to this project, and the copies stay if a file is deleted here.`;
};

// the settings with one channel's new values (after a switch), or without a disconnected one
export const withSlackChannel = (settings, channel) => ({
  ...settings,
  channels: settings.channels.map((current) => (current.id === channel.id ? channel : current)),
});
export const withoutSlackChannel = (settings, connectionId) => ({
  ...settings,
  channels: settings.channels.filter((channel) => channel.id !== connectionId),
});

// Slack's page for this installation, only when it really is one (https, slack.com). Never an incoming webhook
// address (hooks.slack.com): that is a secret, whoever has it can post
export const safeSlackUrl = (url) => {
  try {
    const { protocol, hostname, href } = new URL(url);
    const isSlack = hostname === "slack.com" || hostname.endsWith(".slack.com");
    return protocol === "https:" && isSlack && hostname !== "hooks.slack.com" ? href : null;
  } catch {
    return null;
  }
};
