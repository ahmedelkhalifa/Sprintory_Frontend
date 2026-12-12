import test from "node:test";
import assert from "node:assert/strict";
import {
  averageVelocityLabel,
  canRequestHandover,
  canUseHandover,
  closureTaskResult,
  closureTasksSorted,
  formatBytes,
  handoverFileName,
  handoverView,
  isHandoverDownloadable,
  isHandoverPending,
  upsertJob,
} from "../src/utils/closure.js";
import {
  closurePath,
  hasClosureSummary,
  isProjectActive,
  isProjectReadOnly,
  isProjectReadOnlyError,
  restoreTarget,
} from "../src/utils/project.js";
import { isProjectLifecycleNotification, notificationTargetPath } from "../src/utils/notification.js";
import { historyLine } from "../src/utils/task.js";

const manager = { status: "COMPLETED", roles: ["PROJECT_MANAGER"], permissions: ["ARCHIVE_PROJECT", "VIEW_WORK"] };

test("a project is read-only by the response's flag, else by its status", () => {
  assert.equal(isProjectReadOnly({ status: "ACTIVE", readOnly: false }), false);
  assert.equal(isProjectReadOnly({ status: "ACTIVE", readOnly: true }), true); // an archived workspace
  assert.equal(isProjectReadOnly({ status: "COMPLETED" }), true);
  assert.equal(isProjectReadOnly({ status: "ARCHIVED" }), true);
  assert.equal(isProjectReadOnly({}), false);
  assert.equal(isProjectActive({}), true);
});

test("restore goes back to where the project was archived from", () => {
  assert.equal(restoreTarget({ archivedFrom: "COMPLETED" }), "COMPLETED");
  assert.equal(restoreTarget({ archivedFrom: "ACTIVE" }), "ACTIVE");
  assert.equal(restoreTarget({ archivedFrom: null }), "ACTIVE");
});

test("only a completed project, or one archived after completion, has a closure summary", () => {
  assert.equal(hasClosureSummary({ status: "COMPLETED" }), true);
  assert.equal(hasClosureSummary({ status: "ARCHIVED", archivedFrom: "COMPLETED" }), true);
  assert.equal(hasClosureSummary({ status: "ARCHIVED", archivedFrom: "ACTIVE" }), false);
  assert.equal(hasClosureSummary({ status: "ACTIVE" }), false);
  assert.equal(closurePath({ slug: "acme" }, { id: 7 }), "/workspaces/acme/projects/7/closure");
});

test("the read-only conflict is told from other 409s by its documented text", () => {
  const conflict = (message) => ({ response: { status: 409, data: { code: "CONFLICT", message } } });
  assert.equal(isProjectReadOnlyError(conflict("Project is read-only.")), true);
  assert.equal(isProjectReadOnlyError(conflict("Complete the active sprint first.")), false);
  assert.equal(isProjectReadOnlyError({ response: { status: 403, data: { message: "Project is read-only." } } }), false);
  assert.equal(isProjectReadOnlyError(null), false);
});

test("the handover needs the lifecycle permission, VIEW_WORK and real membership; a request also a completed project", () => {
  assert.equal(canUseHandover(manager), true);
  assert.equal(canRequestHandover(manager), true);
  // a workspace admin outside the project: ARCHIVE_PROJECT, but no roles and no VIEW_WORK
  assert.equal(canUseHandover({ status: "COMPLETED", roles: [], permissions: ["ARCHIVE_PROJECT"] }), false);
  // a plain member
  assert.equal(canUseHandover({ status: "COMPLETED", roles: ["MEMBER"], permissions: ["VIEW_WORK"] }), false);
  // archived: only downloading a still valid package after a restore
  assert.equal(canRequestHandover({ ...manager, status: "ARCHIVED" }), false);
  assert.equal(canRequestHandover({ ...manager, status: "ACTIVE" }), false);
});

test("handover jobs: pending, ready and expired, for the latest completion only", () => {
  const now = Date.parse("2026-12-11T10:00:00Z");
  const job = (id, status, extra = {}) => ({ id, status, closureSummaryId: 42, ...extra });
  assert.equal(isHandoverPending(job("a", "QUEUED")), true);
  assert.equal(isHandoverPending(job("a", "RUNNING")), true);
  assert.equal(isHandoverPending(job("a", "READY")), false);

  const expired = job("old", "READY", { expiresAt: "2026-12-10T10:00:00Z" });
  assert.equal(isHandoverDownloadable(expired, now), false);
  const valid = job("ok", "READY", { expiresAt: "2026-12-18T10:00:00Z" });
  assert.equal(isHandoverDownloadable(valid, now), true);

  const view = handoverView([job("run", "RUNNING"), valid, expired, job("other", "READY", { closureSummaryId: 41, expiresAt: "2026-12-18T10:00:00Z" })], 42, now);
  assert.equal(view.pending.id, "run");
  assert.equal(view.ready.id, "ok");
  assert.equal(view.last.id, "run");
  // a package of an earlier completion is never offered
  assert.equal(handoverView([job("other", "READY", { closureSummaryId: 41, expiresAt: "2026-12-18T10:00:00Z" })], 42, now).ready, null);
  assert.deepEqual(handoverView([], 42, now), { pending: null, ready: null, last: null });
});

test("upsertJob replaces a job in place or adds a new one in front", () => {
  const jobs = [{ id: "b", status: "QUEUED" }, { id: "a", status: "READY" }];
  assert.deepEqual(upsertJob(jobs, { id: "b", status: "RUNNING" }).map((j) => j.status), ["RUNNING", "READY"]);
  assert.deepEqual(upsertJob(jobs, { id: "c", status: "QUEUED" }).map((j) => j.id), ["c", "b", "a"]);
});

test("the download's file name comes from Content-Disposition, else the fallback", () => {
  assert.equal(handoverFileName('attachment; filename="PMP-handover.zip"', "x.zip"), "PMP-handover.zip");
  assert.equal(handoverFileName("attachment; filename*=UTF-8''Proj%20eкт.zip", "x.zip"), "Proj eкт.zip");
  assert.equal(handoverFileName(undefined, "x.zip"), "x.zip");
  assert.equal(handoverFileName("inline", "x.zip"), "x.zip");
});

test("sizes and the closure summary's wording", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(18243), "17.8 KB");
  assert.equal(formatBytes(null), "");
  assert.equal(closureTaskResult({ delivered: true }), "Delivered");
  assert.equal(closureTaskResult({ delivered: false, closedAsWontDo: true }), "Won't do");
  assert.equal(closureTaskResult({ delivered: false }), "Not delivered");
  const tasks = [{ id: 1, delivered: true }, { id: 2, delivered: false }, { id: 3, delivered: true }, { id: 4, delivered: false }];
  assert.deepEqual(closureTasksSorted(tasks).map((t) => t.id), [2, 4, 1, 3]);
  assert.equal(averageVelocityLabel({ averageVelocity: 16.0, averageOf: 1 }), "16 points (last 1 sprint)");
  assert.equal(averageVelocityLabel({ averageVelocity: 16.5, averageOf: 3 }), "16.5 points (last 3 sprints)");
  assert.equal(averageVelocityLabel({ averageVelocity: null, averageOf: 0 }), "No completed sprints with points");
});

test("lifecycle notifications open the project, a handover result its closure page", () => {
  const workspaces = [{ id: 1, slug: "acme" }];
  const target = { kind: "PROJECT", workspaceId: 1, projectId: 12 };
  assert.equal(notificationTargetPath(target, workspaces, "PROJECT_LIFECYCLE_CHANGED"), "/workspaces/acme/projects/12");
  assert.equal(notificationTargetPath(target, workspaces, "PROJECT_HANDOVER_READY"), "/workspaces/acme/projects/12/closure");
  assert.equal(notificationTargetPath(target, workspaces, "PROJECT_HANDOVER_FAILED"), "/workspaces/acme/projects/12/closure");
  assert.equal(isProjectLifecycleNotification("PROJECT_HANDOVER_READY"), true);
  assert.equal(isProjectLifecycleNotification("MENTIONED"), false);
});

test("the Won't do resolution reads as its own history line", () => {
  assert.deepEqual(historyLine({ type: "FIELD_CHANGED", field: "RESOLUTION", oldValue: null, newValue: "WONT_DO" }), {
    text: "closed it as Won't do",
  });
  assert.deepEqual(historyLine({ type: "FIELD_CHANGED", field: "RESOLUTION", oldValue: "WONT_DO", newValue: null }), {
    text: "cleared the Won't do resolution",
  });
});
