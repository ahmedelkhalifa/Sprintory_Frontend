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
  notConfigured: "Slack is not configured on this server, so channels can't be added or tested.",
  audience: "Everyone in this Slack channel will see these updates, even if they are not members of this project.",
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

// the PATCH body: all five switches with one change, the one a Kanban project doesn't show included (§3.5)
export const slackSwitchRequest = (channel, change = {}) =>
  Object.fromEntries(SLACK_SWITCHES.map(({ field }) => [field, Boolean({ ...channel, ...change }[field])]));

// the audit log's one value for all five, "Switches[sprintEvents=true, taskDone=false, ...]", as the ones that are on:
// "Sprint events, Task done", "None"; any other text stays as it is
export const slackSwitchesText = (value) => {
  if (!/^Switches\[.*\]$/.test(value)) return value;
  const on = SLACK_SWITCHES.filter(({ field }) => value.includes(`${field}=true`)).map(({ label }) => label);
  return on.join(", ") || "None";
};

// ---- channels ----

export const needsReconnecting = (channel) => channel?.status === "NEEDS_RECONNECTING";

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
