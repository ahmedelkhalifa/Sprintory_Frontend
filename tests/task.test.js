import test from "node:test";
import assert from "node:assert/strict";
import {
  backlogView,
  canMoveTask,
  deleteTaskMessage,
  describeTasks,
  findAssignee,
  findAssignees,
  taskAssigneeIds,
  findTask,
  formatEstimate,
  formatMinutes,
  historyLine,
  insertAfter,
  labelTone,
  mergeHistory,
  movePermission,
  moveInBacklog,
  needsSubtaskConfirmation,
  projectLabels,
  subtaskChanges,
  subtaskProgress,
  subtaskValues,
  sumEstimates,
  taskChanges,
  taskPath,
  scheduleSummary,
  statusFill,
  taskStage,
  taskValues,
} from "../src/utils/task.js";
import { fromNow } from "../src/utils/format.js";
import { validateSprint, validateSubtask, validateTask } from "../src/utils/validation.js";

const task = (id, extra = {}) => ({ id, title: `Task ${id}`, key: `WR-${id}`, labels: [], estimate: null, ...extra });

// tasks 1..5 in backlog order; sprint 10 holds 4, 5 (in that order)
const state = () => ({
  tasks: [task(1), task(2), task(3), task(4), task(5)],
  sprints: [{ id: 10, name: "Sprint 1", taskIds: [4, 5] }],
});
const ids = (tasks) => tasks.map((t) => t.id);

const COLUMNS = [
  { id: 11, name: "To Do" },
  { id: 12, name: "In Progress" },
  { id: 13, name: "Done" },
];

test("statusFill: to do empty, done full, in-progress columns from half up in board order", () => {
  assert.equal(statusFill(11, COLUMNS), 0);
  assert.equal(statusFill(12, COLUMNS), 0.5);
  assert.equal(statusFill(13, COLUMNS), 1);
  const four = [...COLUMNS.slice(0, 2), { id: 14, name: "Review" }, COLUMNS[2]];
  assert.equal(statusFill(12, four), 0.5);
  assert.equal(statusFill(14, four), 0.75);
});

test("scheduleSummary: the task's length and when it's due, only with both dates", () => {
  assert.equal(scheduleSummary("2026-12-03", "2026-12-10", "2026-12-01"), "7 days · due in 9 days");
  assert.equal(scheduleSummary("2026-12-03", "2026-12-04", "2026-12-03"), "1 day · due tomorrow");
  assert.equal(scheduleSummary("2026-12-03", "2026-12-03", "2026-12-03"), "Same day · due today");
  assert.equal(scheduleSummary("2026-11-20", "2026-11-28", "2026-12-01"), "8 days · due 3 days ago");
  // across the clock change at the end of March: still whole days
  assert.equal(scheduleSummary("2026-03-28", "2026-03-31", "2026-03-28"), "3 days · due in 3 days");
  assert.equal(scheduleSummary("2026-12-03", "", "2026-12-01"), "");
});

test("fromNow counts in the largest whole unit, months and years too", () => {
  const now = Date.parse("2026-12-01T12:00:00Z");
  assert.equal(fromNow("2026-12-01T08:00:00Z", now), "4 hours ago");
  assert.equal(fromNow("2026-10-01T12:00:00Z", now), "2 months ago");
  assert.equal(fromNow("2025-11-01T12:00:00Z", now), "1 year ago");
  assert.equal(fromNow("2026-12-01T11:59:40Z", now), "just now");
  assert.equal(fromNow("not a date", now), "");
});

test("taskPath nests the task under its project", () => {
  assert.equal(taskPath({ id: 3, slug: "acme" }, { id: 7, workspaceId: 3 }, 42), "/workspaces/acme/projects/7/tasks/42");
});

test("taskValues gives a task's form values, so one changed field becomes the only change", () => {
  const current = task(1, { type: "TASK", priority: "MEDIUM", statusId: 11, labels: ["a"], description: null });
  const values = taskValues(current);
  assert.deepEqual(values, {
    title: "Task 1",
    description: "",
    type: "TASK",
    priority: "MEDIUM",
    statusId: 11,
    estimate: "",
    labels: ["a"],
    assigneeId: null,
    startDate: "",
    dueDate: "",
  });
  assert.deepEqual(taskChanges(current, values), {});
  assert.deepEqual(taskChanges(current, { ...values, priority: "HIGH" }), { priority: "HIGH" });
  assert.deepEqual(taskChanges(current, { ...values, estimate: "2" }), { estimate: 2 });
});

test("sumEstimates counts missing estimates as 0", () => {
  assert.equal(sumEstimates([task(1, { estimate: 3 }), task(2), task(3, { estimate: 2 })]), 5);
  assert.equal(sumEstimates([]), 0);
});

test("formatEstimate shows nothing for no estimate", () => {
  assert.equal(formatEstimate(null), "");
  assert.equal(formatEstimate(""), "");
  assert.equal(formatEstimate(0), "0");
  assert.equal(formatEstimate(0.1 + 0.2), "0.3");
});

test("insertAfter puts an item after another, first for null, last for an unknown id", () => {
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(ids(insertAfter(list, { id: 3 }, 1)), [1, 3, 2]);
  assert.deepEqual(ids(insertAfter(list, { id: 3 }, null)), [3, 1, 2]);
  assert.deepEqual(ids(insertAfter(list, { id: 9 }, 99)), [1, 2, 3, 9]);
  assert.deepEqual(insertAfter([4, 5], 6, 4, (x) => x), [4, 6, 5]);
});

test("backlogView puts sprint tasks in their sprints and the rest in the backlog", () => {
  const view = backlogView(state());
  assert.deepEqual(ids(view.backlog), [1, 2, 3]);
  assert.deepEqual(ids(view.sprints[0].tasks), [4, 5]);
  // a deleted task's id is skipped
  const gone = backlogView({ ...state(), sprints: [{ id: 10, taskIds: [99, 5] }] });
  assert.deepEqual(ids(gone.sprints[0].tasks), [5]);
});

test("backlogView leaves out the done items of an ended sprint, which isn't listed", () => {
  // task 3 stayed with sprint 7 when it was completed or cancelled; task 4 was just moved out of the listed sprint 10
  const tasks = [task(1), task(2), task(3, { sprintId: 7 }), task(4, { sprintId: 10 }), task(5, { sprintId: 10 })];
  const view = backlogView({ tasks, sprints: [{ id: 10, name: "Sprint 2", taskIds: [5] }] });
  assert.deepEqual(ids(view.backlog), [1, 2, 4]);
  assert.deepEqual(ids(view.sprints[0].tasks), [5]);
});

test("findTask says which list a task is in", () => {
  const view = backlogView(state());
  assert.equal(findTask(view, 2).sprintId, null);
  assert.equal(findTask(view, 5).sprintId, 10);
  assert.equal(findTask(view, 5).index, 1);
  assert.equal(findTask(view, 99), null);
});

test("moveInBacklog reorders inside the backlog, after a task or first", () => {
  const after = backlogView(moveInBacklog(state(), { taskId: 1, sprintId: null, afterTaskId: 3 }));
  assert.deepEqual(ids(after.backlog), [2, 3, 1]);
  const first = backlogView(moveInBacklog(state(), { taskId: 3, sprintId: null, afterTaskId: null }));
  assert.deepEqual(ids(first.backlog), [3, 1, 2]);
});

test("moveInBacklog moves into a sprint, and out of it back to the task's own backlog place", () => {
  const into = moveInBacklog(state(), { taskId: 2, sprintId: 10, afterTaskId: 4 });
  assert.deepEqual(into.sprints[0].taskIds, [4, 2, 5]);
  assert.deepEqual(ids(backlogView(into).backlog), [1, 3]);

  const out = moveInBacklog(state(), { taskId: 4, sprintId: null, afterTaskId: null });
  assert.deepEqual(out.sprints[0].taskIds, [5]);
  assert.deepEqual(ids(backlogView(out).backlog), [1, 2, 3, 4]);
});

test("moveInBacklog leaves the state alone for unknown tasks or sprints, and doesn't mutate", () => {
  const before = state();
  assert.equal(moveInBacklog(before, { taskId: 99, sprintId: null }), before);
  assert.equal(moveInBacklog(before, { taskId: 1, sprintId: 77 }), before);
  moveInBacklog(before, { taskId: 1, sprintId: 10 });
  assert.deepEqual(before.sprints[0].taskIds, [4, 5]);
});

test("ordering the backlog needs MANAGE_BACKLOG, anything with a sprint MANAGE_SPRINTS", () => {
  assert.equal(movePermission(null, null), "MANAGE_BACKLOG");
  assert.equal(movePermission(null, 10), "MANAGE_SPRINTS");
  assert.equal(movePermission(10, null), "MANAGE_SPRINTS");
  assert.equal(movePermission(10, 11), "MANAGE_SPRINTS");

  const productOwner = { permissions: ["VIEW_WORK", "MANAGE_BACKLOG"] };
  assert.equal(canMoveTask(productOwner, null, null), true);
  assert.equal(canMoveTask(productOwner, null, 10), false);
});

test("taskStage: without categories, first column to do, last done, the rest in progress", () => {
  assert.equal(taskStage(11, COLUMNS), "TODO");
  assert.equal(taskStage(12, COLUMNS), "IN_PROGRESS");
  assert.equal(taskStage(13, COLUMNS), "DONE");
});

test("taskStage follows the column's category, wherever the column is", () => {
  // e.g. a PM moved "Done" before an extra "Archive" column of category TODO
  const columns = [
    { id: 11, name: "To Do", category: "TODO" },
    { id: 13, name: "Done", category: "DONE" },
    { id: 14, name: "Archive", category: "TODO" },
  ];
  assert.equal(taskStage(13, columns), "DONE");
  assert.equal(taskStage(14, columns), "TODO");
});

test("describeTasks names the assignee from the members and adds the stage", () => {
  const members = [{ userId: 7, firstName: "Ada", lastName: "Lovelace" }];
  const [mine, unknown, nobody] = describeTasks(
    [task(1, { assigneeId: 7, statusId: 13 }), task(2, { assigneeId: 8, statusId: 11 }), task(3, { assigneeId: null })],
    { members, columns: COLUMNS },
  );
  assert.equal(mine.assignee.firstName, "Ada");
  assert.equal(mine.stage, "DONE");
  assert.equal(mine.fill, 1);
  assert.deepEqual(unknown.assignee, { userId: 8 });
  assert.equal(nobody.assignee, null);
});

test("taskChanges sends only what changed, and clear flags for emptied fields", () => {
  const current = task(1, {
    title: "Fix login",
    description: "Steps",
    type: "BUG",
    priority: "HIGH",
    statusId: 11,
    estimate: 3,
    labels: ["b", "a"],
    assigneeId: 7,
  });
  const form = { title: "Fix login ", description: "Steps", type: "BUG", priority: "HIGH", statusId: 11, estimate: 3, labels: ["a", "b"], assigneeId: 7 };
  assert.deepEqual(taskChanges(current, form), {});

  assert.deepEqual(taskChanges(current, { ...form, description: " ", estimate: "", assigneeId: null }), {
    clearDescription: true,
    clearEstimate: true,
    clearAssignee: true,
  });
  assert.deepEqual(taskChanges(current, { ...form, statusId: 12, estimate: "5", labels: ["c"], assigneeId: 9 }), {
    statusId: 12,
    estimate: 5,
    assigneeId: 9,
    labels: ["c"],
  });
});

test("taskChanges sends the dates as a pair, and clearDates when both are emptied", () => {
  const dated = task(1, { startDate: "2026-11-10", dueDate: "2026-11-12" });
  const values = taskValues(dated);
  assert.deepEqual(taskChanges(dated, values), {});
  // one date changed: both go, the backend takes them only together
  assert.deepEqual(taskChanges(dated, { ...values, dueDate: "2026-11-14" }), { startDate: "2026-11-10", dueDate: "2026-11-14" });
  assert.deepEqual(taskChanges(dated, { ...values, startDate: "", dueDate: "" }), { clearDates: true });

  const undated = task(2);
  assert.deepEqual(taskChanges(undated, { ...taskValues(undated), startDate: "2026-11-10", dueDate: "2026-11-10" }), {
    startDate: "2026-11-10",
    dueDate: "2026-11-10",
  });
  // emptying dates that weren't set changes nothing
  assert.deepEqual(taskChanges(undated, { ...taskValues(undated), startDate: "", dueDate: "" }), {});
});

test("taskChanges leaves the dates alone for a form that doesn't have them", () => {
  const dated = task(1, { type: "TASK", priority: "LOW", statusId: 11, startDate: "2026-11-10", dueDate: "2026-11-12" });
  const { startDate, dueDate, ...withoutDates } = taskValues(dated);
  assert.ok(startDate && dueDate);
  assert.deepEqual(taskChanges(dated, withoutDates), {});
  assert.deepEqual(taskChanges(dated, { ...withoutDates, priority: "HIGH" }), { priority: "HIGH" });
});

test("validateTask: start and due dates come as a pair, due on or after start", () => {
  const base = { title: "Plan", estimate: "" };
  assert.deepEqual(validateTask({ ...base, startDate: "", dueDate: "" }), {});
  assert.deepEqual(validateTask({ ...base, startDate: "2026-11-10", dueDate: "2026-11-12" }), {});
  // the same day is fine
  assert.deepEqual(validateTask({ ...base, startDate: "2026-11-10", dueDate: "2026-11-10" }), {});
  // only one of the two: the missing one says so
  assert.deepEqual(validateTask({ ...base, startDate: "2026-11-10", dueDate: "" }), { dueDate: "Set both dates or none" });
  assert.deepEqual(validateTask({ ...base, startDate: "", dueDate: "2026-11-10" }), { startDate: "Set both dates or none" });
  assert.deepEqual(validateTask({ ...base, startDate: "2026-11-12", dueDate: "2026-11-10" }), {
    dueDate: "Due date must be on or after the start date",
  });
  // "YYYY-MM-DD" order across months and years
  assert.ok(validateTask({ ...base, startDate: "2026-12-01", dueDate: "2026-11-30" }).dueDate);
  assert.deepEqual(validateTask({ ...base, startDate: "2026-12-31", dueDate: "2027-01-01" }), {});
  assert.deepEqual(validateTask({ ...base, startDate: "20261-01-01", dueDate: "2026-01-02" }), { startDate: "Enter a valid date" });
  // a form without dates (the old drawer) has nothing to check
  assert.deepEqual(validateTask(base), {});
});

test("projectLabels lists each label once, sorted", () => {
  const tasks = [task(1, { labels: ["frontend", "Design"] }), task(2, { labels: ["Design", "api"] })];
  assert.deepEqual(projectLabels(tasks), ["api", "Design", "frontend"]);
});

test("labelTone is stable and ignores case", () => {
  assert.equal(labelTone("Backend"), labelTone("backend"));
  assert.match(labelTone("Design"), /\.main$/);
});

test("validateTask: title ≤ 255, whole-number estimate ≥ 0, label limits", () => {
  assert.deepEqual(validateTask({ title: "Fix login", estimate: "" }), {});
  assert.deepEqual(validateTask({ title: "Fix", estimate: "3", labels: ["a"] }), {});
  assert.ok(validateTask({ title: "  ", estimate: "" }).title);
  assert.ok(validateTask({ title: "x".repeat(256), estimate: "" }).title);
  assert.deepEqual(validateTask({ title: "x".repeat(255) }), {});
  assert.ok(validateTask({ title: "Fix", estimate: "-1" }).estimate);
  assert.ok(validateTask({ title: "Fix", estimate: "2.5" }).estimate);
  assert.ok(validateTask({ title: "Fix", estimate: "abc" }).estimate);
  assert.ok(validateTask({ title: "Fix", labels: Array.from({ length: 21 }, (_, i) => `l${i}`) }).labels);
  assert.ok(validateTask({ title: "Fix", labels: ["x".repeat(51)] }).labels);
});

test("validateSprint checks capacity and dates; starting needs both dates", () => {
  assert.deepEqual(validateSprint({ capacity: "", startDate: "", endDate: "" }), {});
  assert.ok(validateSprint({ capacity: "-3" }).capacity);
  assert.ok(validateSprint({ startDate: "2026-11-10", endDate: "2026-11-01" }).endDate);
  const start = validateSprint({ startDate: "", endDate: "" }, { requireDates: true });
  assert.ok(start.startDate && start.endDate);
});

test("validateSprint follows the backend: whole capacity, dates in pairs, end after start, at most 90 days", () => {
  assert.ok(validateSprint({ capacity: "2.5" }).capacity);
  assert.deepEqual(validateSprint({ capacity: "0" }), {});
  assert.ok(validateSprint({ startDate: "2026-11-10", endDate: "" }).endDate);
  assert.ok(validateSprint({ startDate: "", endDate: "2026-11-10" }).startDate);
  assert.ok(validateSprint({ startDate: "2026-11-10", endDate: "2026-11-10" }).endDate);
  assert.deepEqual(validateSprint({ startDate: "2026-11-10", endDate: "2026-11-11" }), {});
  // Nov 1 to Jan 29 is 90 days with both ends counted; one more is too long
  assert.deepEqual(validateSprint({ startDate: "2026-11-01", endDate: "2027-01-29" }), {});
  assert.ok(validateSprint({ startDate: "2026-11-01", endDate: "2027-01-30" }).endDate);
});

// ----- subtasks -----

const subtask = (extra = {}) => ({ id: 57, title: "Write tests", statusId: 11, assigneeId: null, estimateMinutes: null, ...extra });

test("subtaskChanges sends only what changed, and clear flags for an emptied assignee or time", () => {
  const current = subtask({ assigneeId: 7, estimateMinutes: 90 });
  const values = subtaskValues(current);
  assert.deepEqual(subtaskChanges(current, values), {});
  assert.deepEqual(subtaskChanges(current, { ...values, title: "  Write more tests " }), { title: "Write more tests" });
  assert.deepEqual(subtaskChanges(current, { ...values, statusId: 13 }), { statusId: 13 });
  assert.deepEqual(subtaskChanges(current, { ...values, assigneeId: null }), { clearAssignee: true });
  assert.deepEqual(subtaskChanges(current, { ...values, estimateMinutes: "" }), { clearEstimateMinutes: true });
  assert.deepEqual(subtaskChanges(current, { ...values, estimateMinutes: "45" }), { estimateMinutes: 45 });
  // never story points: a subtask's PATCH has no `estimate`
  assert.equal("estimate" in subtaskChanges(subtask(), { ...subtaskValues(subtask()), estimateMinutes: "30" }), false);
});

test("subtaskChanges sends a changed description, and clearDescription for an emptied one", () => {
  const doc = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }] });
  const current = subtask({ description: doc });
  const values = subtaskValues(current);
  assert.equal(values.description, doc);
  assert.deepEqual(subtaskChanges(current, values), {});
  assert.deepEqual(subtaskChanges(current, { ...values, description: "" }), { clearDescription: true });
  assert.deepEqual(subtaskChanges(subtask(), { ...subtaskValues(subtask()), description: doc }), { description: doc });
});

test("formatMinutes reads like a time", () => {
  assert.equal(formatMinutes(90), "1h 30m");
  assert.equal(formatMinutes(45), "45m");
  assert.equal(formatMinutes(120), "2h");
  assert.equal(formatMinutes(null), "");
  assert.equal(formatMinutes(""), "");
});

test("subtaskProgress: done of total, 0 % without subtasks", () => {
  assert.deepEqual(subtaskProgress({ subtaskDone: 3, subtaskTotal: 5 }), { done: 3, total: 5, percent: 60 });
  assert.deepEqual(subtaskProgress({}), { done: 0, total: 0, percent: 0 });
});

test("validateSubtask: title required, time in whole minutes of 1 or more, or empty", () => {
  assert.deepEqual(validateSubtask({ title: "Tests", estimateMinutes: "" }), {});
  assert.deepEqual(validateSubtask({ title: "Tests", estimateMinutes: "30" }), {});
  assert.ok(validateSubtask({ title: "  " }).title);
  assert.ok(validateSubtask({ title: "x".repeat(256) }).title);
  for (const bad of ["0", "-5", "1.5", "abc"]) assert.ok(validateSubtask({ title: "Tests", estimateMinutes: bad }).estimateMinutes, bad);
});

const entry = (type, field = null, oldValue = null, newValue = null) => ({ id: 1, type, field, oldValue, newValue });

test("historyLine: created, restored, comments and subtasks", () => {
  assert.deepEqual(historyLine(entry("CREATED")), { text: "created the task" });
  assert.deepEqual(historyLine(entry("CREATED"), { subtask: true }), { text: "created the subtask" });
  assert.deepEqual(historyLine(entry("RESTORED")), { text: "restored the task" });
  assert.deepEqual(historyLine(entry("COMMENT_DELETED")), { text: "deleted a comment" });
  assert.deepEqual(historyLine(entry("SUBTASK_ADDED", null, null, "MOB-57 Write tests")), {
    text: "added subtask MOB-57 Write tests",
  });
  assert.deepEqual(historyLine(entry("SUBTASK_REMOVED", null, "MOB-57 Write tests", null)), {
    text: "removed subtask MOB-57 Write tests",
  });
});

test("historyLine: attachments name the file, in whichever value it comes", () => {
  assert.deepEqual(historyLine(entry("ATTACHMENT_ADDED", null, null, "login.webp")), { text: "attached login.webp" });
  assert.deepEqual(historyLine(entry("ATTACHMENT_REMOVED", null, "login.webp", null)), {
    text: "removed the attachment login.webp",
  });
  assert.deepEqual(historyLine(entry("ATTACHMENT_REMOVED", null, null, "login.webp")), {
    text: "removed the attachment login.webp",
  });
  assert.deepEqual(historyLine(entry("ATTACHMENT_ADDED")), { text: "attached a file" });
});

test("historyLine: project files name the file they were attached or removed as", () => {
  assert.deepEqual(historyLine(entry("PROJECT_FILE_ATTACHED", null, null, "Brand guidelines.pdf")), {
    text: "attached project file Brand guidelines.pdf",
  });
  assert.deepEqual(historyLine(entry("PROJECT_FILE_DETACHED", null, "Brand guidelines.pdf", null)), {
    text: "removed project file Brand guidelines.pdf",
  });
  assert.deepEqual(historyLine(entry("PROJECT_FILE_DETACHED")), { text: "removed project file" });
});

test("historyLine: logged time is words with the app's dates, never the private note", () => {
  assert.deepEqual(historyLine(entry("TIME_ENTRY_ADDED", null, null, "1h 30m on 2026-11-28")), {
    text: "logged 1h 30m on Nov 28, 2026",
  });
  assert.deepEqual(historyLine(entry("TIME_ENTRY_CHANGED", null, "1h 30m on 2026-11-28", "2h on 2026-11-27 (note changed)")), {
    text: "changed logged time",
    from: "1h 30m on Nov 28, 2026",
    to: "2h on Nov 27, 2026 (note changed)",
    kind: "values",
  });
  assert.deepEqual(historyLine(entry("TIME_ENTRY_DELETED", null, "2h on 2026-11-27", null)), {
    text: "deleted logged time 2h on Nov 27, 2026",
  });
  assert.deepEqual(historyLine(entry("TIME_ENTRY_ADDED")), { text: "logged time" });
});

test("historyLine: sprint scope changes and carry-overs name the sprints", () => {
  assert.deepEqual(historyLine(entry("SPRINT_SCOPE_CHANGED", null, null, "MOB Sprint 2")), { text: "added it to MOB Sprint 2" });
  assert.deepEqual(historyLine(entry("SPRINT_SCOPE_CHANGED", null, "MOB Sprint 2", null)), {
    text: "removed it from MOB Sprint 2",
  });
  assert.deepEqual(historyLine(entry("CARRIED_OVER", null, "MOB Sprint 2", "MOB Sprint 3")), {
    text: "carried it over from MOB Sprint 2 to MOB Sprint 3",
  });
  assert.deepEqual(historyLine(entry("CARRIED_OVER", null, "MOB Sprint 2", null)), {
    text: "carried it over from MOB Sprint 2 to the backlog",
  });
});

test("historyLine: a carry-over names the ended sprint's id (refId), for the link to its page", () => {
  assert.deepEqual(historyLine({ ...entry("CARRIED_OVER", null, "MOB Sprint 4", null), refId: 42 }), {
    text: "carried it over from MOB Sprint 4 to the backlog",
    sprintId: 42,
  });
  // only a carry-over links: a scope change keeps plain text
  assert.deepEqual(historyLine({ ...entry("SPRINT_SCOPE_CHANGED", null, null, "MOB Sprint 4"), refId: 42 }), {
    text: "added it to MOB Sprint 4",
  });
});

test("historyLine: field changes show both values, empty ones as None", () => {
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "STATUS", "To Do", "In Progress")), {
    text: "changed the status",
    from: "To Do",
    to: "In Progress",
    kind: "status",
  });
  const priority = historyLine(entry("FIELD_CHANGED", "PRIORITY", "LOW", "HIGHEST"));
  assert.deepEqual([priority.text, priority.from, priority.to, priority.kind], ["changed the priority", "Low", "Highest", "values"]);
  const type = historyLine(entry("FIELD_CHANGED", "TYPE", "TASK", "BUG"));
  assert.deepEqual([type.from, type.to], ["Task", "Bug"]);
  const estimate = historyLine(entry("FIELD_CHANGED", "ESTIMATE", null, "5"));
  assert.deepEqual([estimate.text, estimate.from, estimate.to], ["changed the story points", "None", "5"]);
  const minutes = historyLine(entry("FIELD_CHANGED", "ESTIMATE_MINUTES", "60", "90"));
  assert.deepEqual([minutes.text, minutes.from, minutes.to], ["changed the time estimate", "1h", "1h 30m"]);
  const labels = historyLine(entry("FIELD_CHANGED", "LABELS", "backend", null));
  assert.deepEqual([labels.from, labels.to], ["backend", "None"]);
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "DESCRIPTION")), { text: "changed the description" });
});

test("historyLine: start and due dates read as dates, an empty one as None", () => {
  const start = historyLine(entry("FIELD_CHANGED", "START_DATE", null, "2026-11-10"));
  assert.deepEqual(start, { text: "changed the start date", from: "None", to: "Nov 10, 2026", kind: "values" });
  const due = historyLine(entry("FIELD_CHANGED", "DUE_DATE", "2026-11-12", "2026-12-01"));
  assert.deepEqual([due.text, due.from, due.to], ["changed the due date", "Nov 12, 2026", "Dec 1, 2026"]);
  // cleared (clearDates)
  assert.equal(historyLine(entry("FIELD_CHANGED", "DUE_DATE", "2026-11-12", null)).to, "None");
});

test("historyLine: milestone wording depends on what changed", () => {
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "MILESTONE", null, "Beta release")), {
    text: "added it to milestone Beta release",
  });
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "MILESTONE", "Beta release", null)), {
    text: "removed it from milestone Beta release",
  });
  const moved = historyLine(entry("FIELD_CHANGED", "MILESTONE", "Beta release", "Launch"));
  assert.deepEqual([moved.text, moved.from, moved.to], ["changed the milestone", "Beta release", "Launch"]);
});

test("historyLine: assignee wording depends on what changed", () => {
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "ASSIGNEE", null, "Damir G")), { text: "assigned it to Damir G" });
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "ASSIGNEE", "Damir G", null)), { text: "unassigned Damir G" });
  const changed = historyLine(entry("FIELD_CHANGED", "ASSIGNEE", "Ada L", "Damir G"));
  assert.deepEqual([changed.text, changed.from, changed.to], ["changed the assignee", "Ada L", "Damir G"]);
});

test("historyLine: types and fields added later still get a line", () => {
  assert.deepEqual(historyLine(entry("SOMETHING_NEW")), { text: "updated the task" });
  assert.deepEqual(historyLine(entry("FIELD_CHANGED", "SEVERITY", "a", "b")), { text: "updated the task" });
});

test("mergeHistory keeps each entry once, newest first (same moment: higher id first)", () => {
  const at = (id, day) => ({ id, occurredAt: `2026-11-0${day}T10:00:00Z` });
  const merged = mergeHistory([at(4, 3), at(3, 2), at(2, 2)], [at(2, 2), at(1, 1)]);
  assert.deepEqual(
    merged.map((e) => e.id),
    [4, 3, 2, 1],
  );
});

test("deleteTaskMessage warns that a parent's subtasks go with it", () => {
  assert.equal(deleteTaskMessage(task(1)), 'WR-1 "Task 1" will be deleted.');
  assert.equal(
    deleteTaskMessage(task(1, { subtaskTotal: 1 })),
    'WR-1 "Task 1" will be deleted. Its subtask will be deleted too.',
  );
  assert.match(deleteTaskMessage(task(1, { subtaskTotal: 3 })), /Its 3 subtasks will be deleted too/);
});

test("findAssignee names the assignee from the loaded people, else keeps the id", () => {
  const people = [{ userId: 7, firstName: "Ada" }];
  assert.equal(findAssignee(null, people), null);
  assert.equal(findAssignee(7, people).firstName, "Ada");
  assert.deepEqual(findAssignee(9, people), { userId: 9 });
});

test("needsSubtaskConfirmation spots only the open-subtasks refusal", () => {
  assert.equal(needsSubtaskConfirmation({ response: { data: { code: "OPEN_SUBTASKS_CONFIRMATION_REQUIRED" } } }), true);
  assert.equal(needsSubtaskConfirmation({ response: { data: { code: "CONFLICT" } } }), false);
  assert.equal(needsSubtaskConfirmation(new Error("network")), false);
});

test("historyLine words dependency entries with the other task's key", () => {
  const added = { type: "DEPENDENCY_ADDED", field: null, oldValue: null, newValue: "Blocked by PMP-10", refId: 10 };
  assert.deepEqual(historyLine(added), { text: "added blocker PMP-10", taskKey: "PMP-10", taskId: 10 });
  const removed = { type: "DEPENDENCY_REMOVED", field: null, oldValue: "Blocks PMP-11", newValue: null, refId: 11 };
  assert.equal(historyLine(removed).text, "removed blocked task PMP-11");
});


test("multi-assignee edits replace the set, ignore order and clear explicitly", () => {
  const current = task(1, { assigneeId: 2, assigneeIds: [2, 7] });
  assert.deepEqual(taskAssigneeIds(current), [2, 7]);
  assert.deepEqual(taskChanges(current, { ...taskValues(current), assigneeIds: [7, 2, 7] }), {});
  assert.deepEqual(taskChanges(current, { ...taskValues(current), assigneeIds: [] }), { assigneeIds: [] });
  assert.deepEqual(subtaskChanges(current, { ...subtaskValues(current), assigneeIds: [7, 9] }), { assigneeIds: [7, 9] });
  assert.deepEqual(taskAssigneeIds({ assigneeId: 5 }), [5]);
  assert.deepEqual(taskAssigneeIds({ assigneeId: 5, assigneeIds: [] }), []);
  assert.deepEqual(findAssignees(current, [{ userId: 2, firstName: "Ada" }]), [{userId: 2, firstName: "Ada"}, {userId: 7}]);
});
