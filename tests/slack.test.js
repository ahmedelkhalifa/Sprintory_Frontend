import test from "node:test";
import assert from "node:assert/strict";
import {
  SLACK_CALLBACK_MESSAGES,
  SLACK_CONNECT_KEY,
  SLACK_MESSAGES,
  canTurnOnFileSync,
  clearSlackAttempt,
  fileSharingChannels,
  fileSharingText,
  fileSyncNotice,
  hasFileSync,
  needsReconnecting,
  readSlackAttempt,
  safeSlackUrl,
  saveSlackAttempt,
  slackSwitchRequest,
  slackSwitchesFor,
  withSlackChannel,
  withoutSlackChannel,
} from "../src/utils/slack.js";
import { errorMessage } from "../src/utils/apiError.js";

// a sessionStorage stand-in
const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
};

const RETURN_TO = "/workspaces/acme/projects/15/settings/integrations";
const channel = (id, extra = {}) => ({
  id,
  channelName: `#c${id}`,
  status: "CONNECTED",
  sprintEvents: true,
  taskDone: true,
  projectLifecycle: true,
  taskCreatedAssigned: false,
  includeSubtasks: false,
  ...extra,
});

test("the callback only trusts the state saved before leaving for Slack", () => {
  const storage = memoryStorage();
  saveSlackAttempt(storage, { state: "s1", projectId: 15, returnTo: RETURN_TO });
  assert.deepEqual(readSlackAttempt(storage, "s1"), { state: "s1", projectId: 15, returnTo: RETURN_TO });
  assert.equal(readSlackAttempt(storage, "other"), null);
  assert.equal(readSlackAttempt(storage, null), null, "a callback without a state");
  clearSlackAttempt(storage);
  assert.equal(readSlackAttempt(storage, "s1"), null, "used up");
  assert.equal(readSlackAttempt(memoryStorage(), undefined), null);
});

test("a broken saved attempt is no attempt", () => {
  const storage = memoryStorage();
  storage.setItem(SLACK_CONNECT_KEY, "{not json");
  assert.equal(readSlackAttempt(storage, "s1"), null);
  saveSlackAttempt(storage, { state: "s1", projectId: "15/../16", returnTo: RETURN_TO });
  assert.equal(readSlackAttempt(storage, "s1"), null);
});

test("the way back is always a workspace page of this app", () => {
  const storage = memoryStorage();
  const back = (returnTo) => {
    saveSlackAttempt(storage, { state: "s", projectId: 1, returnTo });
    return readSlackAttempt(storage, "s").returnTo;
  };
  assert.equal(back(RETURN_TO), RETURN_TO);
  for (const bad of ["https://evil.example/workspaces/a", "//evil.example", "/\\evil.example", "/workspaces/a\\b", "javascript:alert(1)", undefined]) {
    assert.equal(back(bad), "/", String(bad));
  }
});

test("a change of one switch sends all five event switches, as booleans", () => {
  assert.deepEqual(slackSwitchRequest(channel(1), { taskCreatedAssigned: true }), {
    sprintEvents: true,
    taskDone: true,
    projectLifecycle: true,
    taskCreatedAssigned: true,
    includeSubtasks: false,
  });
  // nothing else of the channel is sent, and a missing value is never null
  assert.deepEqual(Object.values(slackSwitchRequest({ id: 1 })), [false, false, false, false, false]);
});

test("Kanban has no Sprint events switch, but its value is still sent as it was", () => {
  assert.equal(slackSwitchesFor("SCRUM").length, 5);
  const kanban = slackSwitchesFor("KANBAN").map(({ field }) => field);
  assert.deepEqual(kanban, ["taskDone", "projectLifecycle", "taskCreatedAssigned", "includeSubtasks"]);
  assert.equal(slackSwitchRequest(channel(1), { taskDone: false }).sprintEvents, true);
  assert.equal(slackSwitchRequest(channel(1, { sprintEvents: false }), { taskDone: false }).sprintEvents, false);
});

test("file sync is sent as it is with every change, and only when the backend knows it", () => {
  const syncing = channel(1, { fileSync: true, fileSyncStatus: "READY" });
  assert.equal(slackSwitchRequest(syncing, { taskDone: false }).fileSync, true, "another switch doesn't turn it off");
  assert.equal(slackSwitchRequest(syncing, { fileSync: false }).fileSync, false);
  assert.equal(slackSwitchRequest(channel(1, { fileSync: false }), { fileSync: true }).fileSync, true);
  assert.equal("fileSyncStatus" in slackSwitchRequest(syncing), false, "read-only");
  // a backend from before file sync: left out, never null
  assert.equal("fileSync" in slackSwitchRequest(channel(1), { taskDone: false }), false);
  assert.equal("fileSync" in slackSwitchRequest(channel(1, { fileSync: null })), false);
});

test("file sync can only be turned on for a working channel that takes files", () => {
  const ready = channel(1, { fileSync: false, fileSyncStatus: "READY" });
  assert.equal(canTurnOnFileSync(ready, true), true);
  assert.equal(canTurnOnFileSync(ready, false), false, "no Slack on this server");
  assert.equal(canTurnOnFileSync({ ...ready, status: "NEEDS_RECONNECTING" }, true), false);
  for (const fileSyncStatus of ["REAUTH_REQUIRED", "CHANNEL_ACCESS_REQUIRED", "SOMETHING_NEW", undefined]) {
    assert.equal(canTurnOnFileSync({ ...ready, fileSyncStatus }, true), false, String(fileSyncStatus));
  }
  assert.equal(canTurnOnFileSync(channel(1), true), false, "a backend from before file sync");
  assert.equal(hasFileSync(channel(1)), false);
  assert.equal(hasFileSync(ready), true);
});

test("a channel that takes no files says why and how to fix it", () => {
  const withStatus = (fileSyncStatus, extra) => channel(1, { fileSync: false, fileSyncStatus, ...extra });
  assert.equal(fileSyncNotice(withStatus("READY")), null);
  assert.equal(fileSyncNotice(channel(1)), null, "a backend from before file sync");
  // off: only how to make it available; on: files are being missed
  assert.equal(fileSyncNotice(withStatus("REAUTH_REQUIRED")).severity, "info");
  assert.equal(fileSyncNotice(withStatus("REAUTH_REQUIRED", { fileSync: true })).severity, "warning");
  assert.match(fileSyncNotice(withStatus("REAUTH_REQUIRED")).text, /Reconnect this channel/);
  assert.match(fileSyncNotice(withStatus("CHANNEL_ACCESS_REQUIRED")).text, /In Slack, add the Sprintory app/);
  // the whole connection is broken: that warning is enough
  assert.equal(fileSyncNotice(withStatus("REAUTH_REQUIRED", { fileSync: true, status: "NEEDS_RECONNECTING" })), null);
});

test("someone who uploads a file is told which channels get a copy", () => {
  const sharing = (id, extra) => channel(id, { teamId: "T1", teamName: "Acme", fileSync: true, fileSyncStatus: "READY", ...extra });
  const settings = (...channels) => ({ configured: true, canManage: false, channels });
  assert.match(fileSharingText(settings(sharing(1))), /^New files are also copied to #c1 in Slack\./);
  assert.match(fileSharingText(settings(sharing(1), sharing(2))), /copied to #c1 and #c2 in Slack/);
  // the same name in two Slack workspaces
  const twice = settings(sharing(1), sharing(2, { channelName: "#c1", teamId: "T2", teamName: "Client" }));
  assert.match(fileSharingText(twice), /copied to #c1 \(Acme\) and #c1 \(Client\) in Slack/);
});

test("channels that get no copies aren't named", () => {
  const on = { fileSync: true, fileSyncStatus: "READY" };
  const channels = [
    channel(1, { ...on, fileSync: false }),
    channel(2, { ...on, fileSyncStatus: "REAUTH_REQUIRED" }),
    channel(3, { ...on, status: "NEEDS_RECONNECTING" }),
    channel(4),
    channel(5, on),
  ];
  assert.deepEqual(fileSharingChannels({ configured: true, channels }).map((c) => c.id), [5]);
  assert.equal(fileSharingText({ configured: true, channels: channels.slice(0, 4) }), "");
  assert.equal(fileSharingText({ configured: false, channels }), "", "no Slack on this server");
  assert.equal(fileSharingText(null), "", "not loaded, or it failed to");
});

test("one channel is replaced or removed, the others stay as they are", () => {
  const settings = { configured: true, canManage: true, channels: [channel(1), channel(2)] };
  const changed = withSlackChannel(settings, channel(2, { taskDone: false }));
  assert.deepEqual(changed.channels.map((c) => c.taskDone), [true, false]);
  assert.equal(changed.channels[0], settings.channels[0]);
  assert.deepEqual(withoutSlackChannel(settings, 1).channels.map((c) => c.id), [2]);
  assert.equal(settings.channels.length, 2, "the old settings aren't changed");
  assert.equal(needsReconnecting(channel(1)), false);
  assert.equal(needsReconnecting(channel(1, { status: "NEEDS_RECONNECTING" })), true);
});

test("only https slack.com pages become links, never a webhook address", () => {
  assert.equal(safeSlackUrl("https://example.slack.com/services/B123"), "https://example.slack.com/services/B123");
  assert.equal(safeSlackUrl("https://slack.com/apps"), "https://slack.com/apps");
  assert.equal(safeSlackUrl("https://hooks.slack.com/services/T1/B1/secret"), null);
  assert.equal(safeSlackUrl("http://example.slack.com/services/B123"), null);
  assert.equal(safeSlackUrl("https://slack.com.evil.example/a"), null);
  assert.equal(safeSlackUrl("https://evilslack.com/a"), null);
  assert.equal(safeSlackUrl("javascript:alert(1)"), null);
  assert.equal(safeSlackUrl(null), null);
});

test("a read-only project's refusal shows the backend's words, not \"name already in use\"", () => {
  const refusal = (code, message) => ({ response: { status: 409, data: { code, message } } });
  const readOnly = refusal("CONFLICT", "Project is read-only.");
  assert.equal(errorMessage(readOnly, undefined, SLACK_MESSAGES), "Project is read-only.");
  assert.equal(errorMessage(readOnly, undefined, SLACK_CALLBACK_MESSAGES), "Project is read-only.");
  assert.equal(
    errorMessage(refusal("SLACK_CHANNEL_LIMIT_REACHED", "A project can have at most 5 Slack channels."), undefined, SLACK_CALLBACK_MESSAGES),
    "A project can have at most 5 Slack channels.",
  );
});
