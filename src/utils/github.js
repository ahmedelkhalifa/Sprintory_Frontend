// GitHub integration (R28, PMP-58, backend integrations-docs.md §3-4): pure helpers for the Integrations settings,
// the GitHub callback page, a task's GitHub section and the board's PR badge. The backend finds the task keys,
// stores the links and moves the tasks; these only word and link what it answers.

// at most this many active connections per project (§3.3, 409 GITHUB_REPOSITORY_LIMIT_REACHED)
export const MAX_REPOSITORIES = 5;

// the settings section's url segment (projectSettingsPath)
export const INTEGRATIONS_SECTION = "integrations";

// the frontend route GitHub sends the browser back to (the app's Callback URL, §9.1)
export const GITHUB_CALLBACK_PATH = "/integrations/github/callback";

// where the connect attempt is kept between leaving for GitHub and coming back (§3 step 1)
export const GITHUB_CONNECT_KEY = "sprintory.githubConnect";

// how long a saved attempt is trusted: GitHub's code and our connectToken both live about 10 minutes
const CONNECT_TTL_MS = 30 * 60 * 1000;

export const GITHUB_TEXTS = {
  notConfigured: "GitHub is not configured on this server.",
  stateMismatch: "The GitHub sign-in could not be verified. Try again.",
  noRepositories: "Install the GitHub App on a repository first.",
  autoMove: "Move linked tasks to Done when their pull request is merged",
  branchCommits: "Link every commit on a task's branch, even without the key in its message",
  disconnected: "Repository disconnected",
};

// a random `state` for the GitHub round trip: 16 bytes as hex
export const newConnectState = (random = (bytes) => crypto.getRandomValues(bytes)) =>
  Array.from(random(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

// a GitHub url with our `state` added, whatever query it already has (installUrl has none, authorizeUrl has one)
export const withState = (url, state) => {
  if (!url) return null;
  const parsed = new URL(url);
  parsed.searchParams.set("state", state);
  return parsed.toString();
};

// saves { state, projectId, returnTo } before leaving for GitHub; `storage` is sessionStorage in the app
export const saveConnectAttempt = (storage, { state, projectId, returnTo }, now = Date.now()) => {
  storage.setItem(GITHUB_CONNECT_KEY, JSON.stringify({ state, projectId, returnTo, savedAt: now }));
};

const parseAttempt = (raw) => {
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
};

// the saved attempt when GitHub's `state` matches it (and it isn't stale), else null. Only reads: pair it with
// clearConnectAttempt, so the same callback url can't be replayed
export const readConnectAttempt = (storage, state, now = Date.now()) => {
  const saved = parseAttempt(storage.getItem(GITHUB_CONNECT_KEY));
  if (!saved || !state || saved.state !== state || !saved.projectId) return null;
  if (typeof saved.savedAt === "number" && now - saved.savedAt > CONNECT_TTL_MS) return null;
  return { projectId: saved.projectId, returnTo: saved.returnTo || "/" };
};

export const clearConnectAttempt = (storage) => storage.removeItem(GITHUB_CONNECT_KEY);

// read and use up in one go
export const takeConnectAttempt = (storage, state, now = Date.now()) => {
  const attempt = readConnectAttempt(storage, state, now);
  clearConnectAttempt(storage);
  return attempt;
};

// active connections first by connectedAt (the backend's order), then the disconnected ones
export const activeConnections = (connections = []) => connections.filter((connection) => !connection.disconnectedAt);
export const pastConnections = (connections = []) => connections.filter((connection) => connection.disconnectedAt);
export const canConnectMore = (connections = []) => activeConnections(connections).length < MAX_REPOSITORIES;

// how many more repositories the callback page lets this project pick: the limit less its active connections, never
// below 0; null when the settings couldn't be loaded (the backend still checks, 409 GITHUB_REPOSITORY_LIMIT_REACHED)
export const connectRoom = (settings) =>
  settings ? Math.max(0, MAX_REPOSITORIES - activeConnections(settings.connections).length) : null;

// "a/web", "a/web and a/api", "a/web, a/api and a/docs"
export const repositoryList = (names = []) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

// the notice on the Integrations page after the callback page connected `names` (one name, as before, or several)
export const connectedText = (names) => {
  const list = [names].flat().filter(Boolean);
  return list.length ? `${repositoryList(list)} ${list.length === 1 ? "is" : "are"} connected.` : "";
};

// refusals after which the next repository can't go through either: the GitHub choice expired or is no longer valid,
// or the project is full. The rest are then left out, not sent
export const CONNECT_STOPS = ["INVALID_TOKEN", "BAD_REQUEST", "GITHUB_AUTHORIZATION_FAILED", "GITHUB_REPOSITORY_LIMIT_REACHED"];

// Connects the picked repositories one after another with the same connectToken (it stays valid for its 10 minutes;
// 3.3 takes one repository per request). `connectOne(id)` sends one; `describe(err)` words a refusal. Answers
// { connected: [id], failed: [{ id, message }], skipped: [id], stop: code | null }: a refusal in CONNECT_STOPS ends
// it and the rest are `skipped`; any other refusal (e.g. already connected meanwhile) only fails that one
export const connectAll = async (ids, connectOne, describe) => {
  const result = { connected: [], failed: [], skipped: [], stop: null };
  for (const [index, id] of ids.entries()) {
    try {
      await connectOne(id);
      result.connected.push(id);
    } catch (err) {
      const code = err?.response?.data?.code ?? null;
      result.failed.push({ id, message: describe(err) });
      if (CONNECT_STOPS.includes(code)) {
        result.stop = code;
        result.skipped = ids.slice(index + 1);
        break;
      }
    }
  }
  return result;
};

// a pull request's state: its words and its color (theme palette pullRequest.*, GitHub's own colors)
export const PULL_REQUEST_STATES = {
  OPEN: { label: "Open", tone: "pullRequest.open" },
  MERGED: { label: "Merged", tone: "pullRequest.merged" },
  CLOSED: { label: "Closed", tone: "pullRequest.closed" },
};
export const pullRequestState = (state) => PULL_REQUEST_STATES[state] ?? null;

// the board card's badge: "PR #12 · Open", null without a linked pull request (TaskResponse.pullRequest, §3.7)
export const pullRequestBadge = (pullRequest) => {
  const meta = pullRequest && pullRequestState(pullRequest.state);
  if (!meta) return null;
  return { ...meta, text: `#${pullRequest.number}`, label: `Pull request #${pullRequest.number}: ${meta.label.toLowerCase()}`, url: pullRequest.url };
};

export const GITHUB_LINK_TYPES = {
  BRANCH: { label: "Branch" },
  COMMIT: { label: "Commit" },
  PULL_REQUEST: { label: "Pull request" },
};

// one link's line on the task page: a pull request leads with its number; titles are GitHub's plain text
export const githubLinkTitle = (link) =>
  link.type === "PULL_REQUEST" && link.number != null ? `#${link.number} ${link.title ?? ""}`.trim() : link.title ?? "";

// a GitHub link only when it really is one (an https github.com url); anything else is shown without a link
export const safeGitHubUrl = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && (parsed.hostname === "github.com" || parsed.hostname.endsWith(".github.com"))
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
};

// a status move GitHub made for an unassigned task has no actor id (§4.5): the history shows a GitHub icon then
export const isGitHubActor = (actor) => Boolean(actor) && actor.id == null && /^GitHub\b/.test(actor.name ?? "");

// the Disconnect confirmation (§7.1 step 5)
export const disconnectMessage = (connection) =>
  `Disconnect ${connection.fullName}? New activity will no longer be linked; existing links stay.`;
