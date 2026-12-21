import test from "node:test";
import assert from "node:assert/strict";
import {
  isGitHubNotification,
  mergeNotifications,
  notificationTargetPath,
  notificationWhere,
  preferenceDefaults,
  preferencesAtDefaults,
} from "../src/utils/notification.js";

const workspaces = [{ id: 4, slug: "acme", name: "Acme" }];
const note = (id, createdAt, extra = {}) => ({ id, createdAt, read: false, message: `n${id}`, ...extra });

test("notificationTargetPath: a task opens the task page under the workspace slug", () => {
  const target = { kind: "TASK", workspaceId: 4, projectId: 15, taskId: 230, taskKey: "MOB-42" };
  assert.equal(notificationTargetPath(target, workspaces), "/workspaces/acme/projects/15/tasks/230");
});

test("GITHUB_MOVE_SKIPPED shows GitHub's mark and opens its task", () => {
  assert.equal(isGitHubNotification("GITHUB_MOVE_SKIPPED"), true);
  assert.equal(isGitHubNotification("TASK_STATUS_CHANGED"), false);
  assert.equal(isGitHubNotification(undefined), false);
  const target = { kind: "TASK", workspaceId: 4, projectId: 15, taskId: 230 };
  assert.equal(notificationTargetPath(target, workspaces, "GITHUB_MOVE_SKIPPED"), "/workspaces/acme/projects/15/tasks/230");
});

test("notificationTargetPath: a project (membership, roles) opens the project", () => {
  const target = { kind: "PROJECT", workspaceId: 4, projectId: 15, taskId: null };
  assert.equal(notificationTargetPath(target, workspaces), "/workspaces/acme/projects/15");
  assert.equal(notificationTargetPath(target, workspaces, "PROJECT_MEMBER_ADDED"), "/workspaces/acme/projects/15");
});

test("notificationTargetPath: sprint notifications open the Board (started, overdue) or the Sprints tab (ended)", () => {
  const target = { kind: "PROJECT", workspaceId: 4, projectId: 15, taskId: null };
  assert.equal(notificationTargetPath(target, workspaces, "SPRINT_STARTED"), "/workspaces/acme/projects/15/board");
  assert.equal(notificationTargetPath(target, workspaces, "SPRINT_OVERDUE"), "/workspaces/acme/projects/15/board");
  assert.equal(notificationTargetPath(target, workspaces, "SPRINT_COMPLETED"), "/workspaces/acme/projects/15/sprints");
  assert.equal(notificationTargetPath(target, workspaces, "SPRINT_CANCELLED"), "/workspaces/acme/projects/15/sprints");
});

test("notificationTargetPath: a sprint (ended, its retro, a mention on a card) opens the sprint's page", () => {
  const target = { kind: "SPRINT", workspaceId: 4, projectId: 15, taskId: null, sprintId: 42 };
  for (const type of ["SPRINT_COMPLETED", "SPRINT_CANCELLED", "RETRO_REMINDER", "RETRO_OPENED", "RETRO_CLOSED", "MENTIONED"]) {
    assert.equal(notificationTargetPath(target, workspaces, type), "/workspaces/acme/projects/15/sprints/42");
  }
  // without its id, at least the list it is in
  assert.equal(
    notificationTargetPath({ ...target, sprintId: null }, workspaces, "RETRO_OPENED"),
    "/workspaces/acme/projects/15/sprints",
  );
  assert.equal(notificationTargetPath({ ...target, projectId: null }, workspaces, "RETRO_OPENED"), null);
});

test("notificationTargetPath: a mention about a project is a chat mention and opens the Chat tab", () => {
  const target = { kind: "PROJECT", workspaceId: 4, projectId: 15, taskId: null };
  assert.equal(notificationTargetPath(target, workspaces, "MENTIONED"), "/workspaces/acme/projects/15/chat");
  // a mention in a comment or a description still opens the task
  const task = { kind: "TASK", workspaceId: 4, projectId: 15, taskId: 230 };
  assert.equal(notificationTargetPath(task, workspaces, "MENTIONED"), "/workspaces/acme/projects/15/tasks/230");
});

test("notificationTargetPath: a workspace not in the list yet uses its id (the guard redirects it)", () => {
  const target = { kind: "TASK", workspaceId: 9, projectId: 2, taskId: 7 };
  assert.equal(notificationTargetPath(target, workspaces), "/workspaces/9/projects/2/tasks/7");
  assert.equal(notificationTargetPath({ kind: "PROJECT", workspaceId: 9, projectId: 2 }), "/workspaces/9/projects/2");
});

test("notificationTargetPath: nothing to open", () => {
  assert.equal(notificationTargetPath({ kind: "NONE", workspaceId: null, projectId: null }, workspaces), null);
  assert.equal(notificationTargetPath({ kind: "TASK", workspaceId: 4, projectId: null }, workspaces), null);
  assert.equal(notificationTargetPath({ kind: "OTHER", workspaceId: 4, projectId: 1 }, workspaces), null);
  assert.equal(notificationTargetPath(null, workspaces), null);
});

test("notificationWhere: project and workspace, only the workspace, or nothing", () => {
  assert.equal(
    notificationWhere({ project: { id: 15, name: "Mobile App" }, workspace: { id: 4, name: "Acme" } }),
    "Mobile App · Acme",
  );
  assert.equal(notificationWhere({ project: null, workspace: { id: 4, name: "Acme" } }), "Acme");
  assert.equal(notificationWhere({ project: null, workspace: null }), "");
});

test("mergeNotifications: newest first, each id once, the first copy wins", () => {
  const loaded = [note(2, "2026-11-03T10:00:00Z", { read: true }), note(1, "2026-11-03T09:00:00Z")];
  const streamed = note(3, "2026-11-03T11:00:00Z");
  const again = note(2, "2026-11-03T10:00:00Z", { read: false });

  const merged = mergeNotifications([streamed], loaded, [again]);
  assert.deepEqual(merged.map((n) => n.id), [3, 2, 1]);
  assert.equal(merged[1].read, true);
});

test("mergeNotifications: the same time is ordered by id, like the backend", () => {
  const at = "2026-11-03T10:00:00Z";
  assert.deepEqual(mergeNotifications([note(5, at)], [note(8, at), note(6, at)]).map((n) => n.id), [8, 6, 5]);
  assert.deepEqual(mergeNotifications([], []), []);
});

const prefs = [
  { category: "ASSIGNMENT", inApp: true, email: false, locked: false, defaultInApp: true, defaultEmail: true },
  { category: "COMMENT", inApp: true, email: false, locked: false, defaultInApp: true, defaultEmail: false },
  { category: "SECURITY", inApp: true, email: true, locked: true, defaultInApp: true, defaultEmail: true },
];

test("preferenceDefaults: every unlocked category with its defaults", () => {
  assert.deepEqual(preferenceDefaults(prefs), [
    { category: "ASSIGNMENT", inApp: true, email: true },
    { category: "COMMENT", inApp: true, email: false },
  ]);
});

test("preferencesAtDefaults: locked rows don't count", () => {
  assert.equal(preferencesAtDefaults(prefs), false);
  assert.equal(preferencesAtDefaults(prefs.slice(1)), true);
});

test("a TASK_UNBLOCKED notification opens the task that is no longer blocked", () => {
  const target = { kind: "TASK", workspaceId: 1, projectId: 5, taskId: 15 };
  assert.equal(
    notificationTargetPath(target, [{ id: 1, slug: "acme" }], "TASK_UNBLOCKED"),
    "/workspaces/acme/projects/5/tasks/15",
  );
});

test("notificationTargetPath: an allocation of the project opens the Allocations page, one of a task the task", () => {
  const project = { kind: "PROJECT", workspaceId: 4, projectId: 15, taskId: null };
  for (const type of ["ALLOCATION_ADDED", "ALLOCATION_CHANGED", "ALLOCATION_REMOVED"]) {
    assert.equal(notificationTargetPath(project, workspaces, type), "/workspaces/acme/projects/15/allocations");
  }
  const task = { kind: "TASK", workspaceId: 4, projectId: 15, taskId: 230 };
  assert.equal(notificationTargetPath(task, workspaces, "ALLOCATION_ADDED"), "/workspaces/acme/projects/15/tasks/230");
});

test("notificationTargetPath: a Slack channel with a problem opens the project's Integrations settings", () => {
  const target = { kind: "PROJECT", workspaceId: 4, projectId: 15, taskId: null };
  for (const type of ["SLACK_NEEDS_RECONNECTING", "SLACK_FILE_SYNC_NEEDS_ATTENTION"]) {
    assert.equal(notificationTargetPath(target, workspaces, type), "/workspaces/acme/projects/15/settings/integrations", type);
  }
});

test("a channel mention opens its exact channel and message", () => {
  const target = { kind: "CHAT", workspaceId: 4, projectId: 42, channelId: 11, messageId: 123 };
  assert.equal(notificationTargetPath(target, [{ id: 4, slug: "acme" }], "MENTIONED"),
    "/workspaces/acme/projects/42/chat?channelId=11&messageId=123");
  assert.equal(notificationTargetPath({ ...target, messageId: null }, [], "MENTIONED"), null);
});
