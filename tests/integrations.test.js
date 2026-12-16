import test from "node:test";
import assert from "node:assert/strict";
import {
  GITHUB_CONNECT_KEY,
  MAX_REPOSITORIES,
  activeConnections,
  canConnectMore,
  connectAll,
  connectRoom,
  connectedText,
  disconnectMessage,
  githubLinkTitle,
  isGitHubActor,
  newConnectState,
  pastConnections,
  pullRequestBadge,
  safeGitHubUrl,
  saveConnectAttempt,
  takeConnectAttempt,
  withState,
} from "../src/utils/github.js";
import { canCreateProjectFeed, projectFeedRows } from "../src/utils/calendarFeed.js";

// a sessionStorage stand-in
const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
};

test("state: 32 hex characters, different every time", () => {
  const a = newConnectState();
  assert.match(a, /^[0-9a-f]{32}$/);
  assert.notEqual(a, newConnectState());
});

test("state is added to both GitHub urls, whatever query they have", () => {
  assert.equal(withState("https://github.com/apps/sprintory/installations/new", "abc"), "https://github.com/apps/sprintory/installations/new?state=abc");
  assert.equal(
    withState("https://github.com/login/oauth/authorize?client_id=Iv23li", "abc"),
    "https://github.com/login/oauth/authorize?client_id=Iv23li&state=abc",
  );
  assert.equal(withState(null, "abc"), null);
});

test("the callback only trusts a matching, fresh state, and uses it up", () => {
  const storage = memoryStorage();
  saveConnectAttempt(storage, { state: "s1", projectId: 15, returnTo: "/workspaces/acme/projects/15/settings/integrations" }, 1000);
  assert.equal(takeConnectAttempt(storage, "other", 2000), null);
  // the mismatch used it up: even the right state no longer works
  assert.equal(takeConnectAttempt(storage, "s1", 2000), null);

  saveConnectAttempt(storage, { state: "s2", projectId: 15, returnTo: "/x" }, 1000);
  assert.deepEqual(takeConnectAttempt(storage, "s2", 2000), { projectId: 15, returnTo: "/x" });
  assert.equal(storage.getItem(GITHUB_CONNECT_KEY), null);

  saveConnectAttempt(storage, { state: "s3", projectId: 15, returnTo: "/x" }, 0);
  assert.equal(takeConnectAttempt(storage, "s3", 31 * 60 * 1000), null, "stale");
  storage.setItem(GITHUB_CONNECT_KEY, "{not json");
  assert.equal(takeConnectAttempt(storage, "s3"), null);
  assert.equal(takeConnectAttempt(memoryStorage(), undefined), null);
});

test("connections: active ones, past ones, and the limit of 5", () => {
  const conn = (id, disconnectedAt = null) => ({ id, fullName: `a/r${id}`, disconnectedAt });
  const list = [conn(1), conn(2), conn(3, "2026-12-10T10:00:00Z")];
  assert.deepEqual(activeConnections(list).map((c) => c.id), [1, 2]);
  assert.deepEqual(pastConnections(list).map((c) => c.id), [3]);
  assert.equal(canConnectMore(list), true);
  const full = Array.from({ length: MAX_REPOSITORIES }, (_, i) => conn(i + 1));
  assert.equal(canConnectMore(full), false);
  assert.equal(canConnectMore([...full.slice(1), conn(9, "2026-12-01T00:00:00Z")]), true);
  assert.equal(disconnectMessage(conn(1)), "Disconnect a/r1? New activity will no longer be linked; existing links stay.");
});

test("the board badge: number and state, nothing without a pull request", () => {
  assert.deepEqual(pullRequestBadge({ number: 12, state: "OPEN", url: "https://github.com/a/b/pull/12" }), {
    label: "Pull request #12: open",
    tone: "pullRequest.open",
    text: "#12",
    url: "https://github.com/a/b/pull/12",
  });
  assert.equal(pullRequestBadge({ number: 12, state: "MERGED" }).tone, "pullRequest.merged");
  assert.equal(pullRequestBadge({ number: 12, state: "CLOSED" }).label, "Pull request #12: closed");
  assert.equal(pullRequestBadge(null), null);
  assert.equal(pullRequestBadge({ number: 1, state: "DRAFTED" }), null);
});

test("a link's title: pull requests lead with their number", () => {
  assert.equal(githubLinkTitle({ type: "PULL_REQUEST", number: 12, title: "SPR-12 login" }), "#12 SPR-12 login");
  assert.equal(githubLinkTitle({ type: "COMMIT", number: null, title: "Fix login SPR-12" }), "Fix login SPR-12");
  assert.equal(githubLinkTitle({ type: "BRANCH", title: "feature/SPR-15-search" }), "feature/SPR-15-search");
});

test("only https github.com urls become links", () => {
  assert.equal(safeGitHubUrl("https://github.com/a/b/pull/12"), "https://github.com/a/b/pull/12");
  assert.equal(safeGitHubUrl("javascript:alert(1)"), null);
  assert.equal(safeGitHubUrl("http://github.com/a"), null);
  assert.equal(safeGitHubUrl("https://github.com.evil.example/a"), null);
  assert.equal(safeGitHubUrl(undefined), null);
});

test("a GitHub move of an unassigned task has no actor id", () => {
  assert.equal(isGitHubActor({ id: null, name: "GitHub (PR #12)" }), true);
  assert.equal(isGitHubActor({ id: 7, name: "GitHub (PR #12) - Damir Gabaidullin" }), false);
  assert.equal(isGitHubActor({ id: null, name: "Someone" }), false);
  assert.equal(isGitHubActor(null), false);
});

test("project feeds: who can create one, and the rows", () => {
  const ws = { id: 1, name: "Acme" };
  const project = (id, name, permissions = ["VIEW_WORK", "CALENDAR_FEED"], status = "ACTIVE") => ({ id, name, key: name.slice(0, 3).toUpperCase(), permissions, status });
  assert.equal(canCreateProjectFeed(project(1, "Web"), ws), true);
  assert.equal(canCreateProjectFeed(project(1, "Web", ["VIEW_WORK"]), ws), false, "a Viewer");
  assert.equal(canCreateProjectFeed(project(1, "Web", undefined, "COMPLETED"), ws), false);
  assert.equal(canCreateProjectFeed(project(1, "Web"), { ...ws, archivedAt: "2026-12-01T00:00:00Z" }), false);

  const rows = projectFeedRows(
    [
      { project: project(1, "web"), workspace: ws },
      { project: project(2, "Api", ["VIEW_WORK"]), workspace: ws },
      { project: project(3, "Mobile", undefined, "ARCHIVED"), workspace: ws },
    ],
    [
      { projectId: 3, projectName: "Mobile", projectKey: "MOB", createdAt: "2026-12-11T10:31:00Z" },
      { projectId: 9, projectName: "Billing", projectKey: "BIL", createdAt: "2026-12-10T10:31:00Z" },
    ],
  );
  // a Viewer's project without a feed is left out; read-only or no longer listed projects stay while they have one
  assert.deepEqual(rows.map((r) => [r.projectId, r.canCreate, Boolean(r.createdAt)]), [
    [9, false, true],
    [3, false, true],
    [1, true, false],
  ]);
});

test("connectRoom: what's left of the limit, never below 0, null without settings", () => {
  const conn = (id, disconnectedAt = null) => ({ id, disconnectedAt });
  assert.equal(connectRoom({ connections: [conn(1), conn(2), conn(3, "2026-12-01T00:00:00Z")] }), MAX_REPOSITORIES - 2);
  assert.equal(connectRoom({ connections: Array.from({ length: 6 }, (_, i) => conn(i)) }), 0);
  assert.equal(connectRoom({ connections: [] }), MAX_REPOSITORIES);
  assert.equal(connectRoom(null), null);
});

test("connectedText names one or several repositories", () => {
  assert.equal(connectedText("a/web"), "a/web is connected.");
  assert.equal(connectedText(["a/web", "a/api"]), "a/web and a/api are connected.");
  assert.equal(connectedText(["a/web", "a/api", "a/docs"]), "a/web, a/api and a/docs are connected.");
  assert.equal(connectedText([]), "");
  assert.equal(connectedText(null), "");
});

test("connectAll connects one by one, keeps going past a single refusal and stops at one that ends it", async () => {
  const refusal = (code, message) => Object.assign(new Error(message), { response: { data: { code, message } } });
  const describe = (err) => err.response?.data?.message ?? "failed";
  const sent = [];
  const answers = { 2: refusal("GITHUB_REPOSITORY_ALREADY_CONNECTED", "Already connected."), 3: refusal("GITHUB_REPOSITORY_LIMIT_REACHED", "Full.") };
  const one = async (id) => {
    sent.push(id);
    if (answers[id]) throw answers[id];
  };
  assert.deepEqual(await connectAll([1, 2, 3, 4], one, describe), {
    connected: [1],
    failed: [{ id: 2, message: "Already connected." }, { id: 3, message: "Full." }],
    skipped: [4],
    stop: "GITHUB_REPOSITORY_LIMIT_REACHED",
  });
  assert.deepEqual(sent, [1, 2, 3]); // 4 is never sent
  assert.deepEqual(await connectAll([5, 6], async () => {}, describe), { connected: [5, 6], failed: [], skipped: [], stop: null });
});
