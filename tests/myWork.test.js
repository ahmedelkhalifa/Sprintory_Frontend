import test from "node:test";
import assert from "node:assert/strict";
import {
  boardSummary,
  daysToDue,
  dueText,
  firstOfGroups,
  openAssigned,
  projectProgress,
  projectsByWork,
  setupSteps,
  share,
  sortMyWork,
  sprintDays,
  sprintDaysText,
  sprintPoints,
  workFacts,
  workGroups,
} from "../src/utils/myWork.js";

const columns = [
  { id: 1, name: "To Do", category: "TODO" },
  { id: 2, name: "In Progress", category: "IN_PROGRESS" },
  { id: 3, name: "Done", category: "DONE" },
];
const project = { id: 8, name: "mobile app" };

test("openAssigned leaves out done tasks and adds the project, stage and status fill", () => {
  const tasks = [
    { id: 1, statusId: 1 },
    { id: 2, statusId: 3 },
    { id: 3, statusId: 2 },
  ];
  const items = openAssigned(project, columns, tasks);
  assert.deepEqual(items.map((item) => item.task.id), [1, 3]);
  assert.equal(items[0].project, project);
  assert.equal(items[0].stage, "TODO");
  assert.equal(items[1].stage, "IN_PROGRESS");
  assert.deepEqual(items.map((item) => item.fill), [0, 0.5]);
});

test("sortMyWork puts higher priorities first, then the most recently updated", () => {
  const item = (id, priority, updatedAt) => ({ task: { id, priority, updatedAt }, project });
  const sorted = sortMyWork([
    item(1, "LOW", "2026-11-10T10:00:00Z"),
    item(2, "HIGHEST", "2026-11-01T10:00:00Z"),
    item(3, "MEDIUM", "2026-11-09T10:00:00Z"),
    item(4, undefined, "2026-11-10T10:00:00Z"),
    item(5, "HIGHEST", "2026-11-05T10:00:00Z"),
  ]);
  assert.deepEqual(sorted.map((i) => i.task.id), [5, 2, 4, 3, 1]);
});

test("sprintDays counts both ends and finds today", () => {
  const sprint = { startDate: "2026-11-03", endDate: "2026-11-12" };
  assert.deepEqual(sprintDays(sprint, new Date(2026, 10, 3)), { total: 10, current: 0, overdue: 0 });
  assert.deepEqual(sprintDays(sprint, new Date(2026, 10, 12)), { total: 10, current: 9, overdue: 0 });
  assert.deepEqual(sprintDays(sprint, new Date(2026, 10, 1)), { total: 10, current: -1, overdue: 0 });
  assert.deepEqual(sprintDays(sprint, new Date(2026, 10, 14)), { total: 10, current: 10, overdue: 2 });
  assert.equal(sprintDays({ startDate: "2026-11-03" }), null);
});

test("sprintDaysText words the day-strip", () => {
  assert.equal(sprintDaysText({ total: 10, current: 3, overdue: 0 }), "7 days left");
  assert.equal(sprintDaysText({ total: 10, current: 9, overdue: 0 }), "last day");
  assert.equal(sprintDaysText({ total: 10, current: -1, overdue: 0 }), "not started yet");
  assert.equal(sprintDaysText({ total: 10, current: 10, overdue: 1 }), "1 day past the end date");
  assert.equal(sprintDaysText(null), "");
});

test("boardSummary counts tasks per stage and finds columns over their limit", () => {
  const board = [
    { id: 1, name: "Backlog", category: "TODO", taskCount: 3 },
    { id: 2, name: "To Do", category: "TODO", taskCount: 1 },
    { id: 3, name: "In Progress", category: "IN_PROGRESS", taskCount: 4, wipExceeded: true },
    { id: 4, name: "Done", category: "DONE", taskCount: 6 },
  ];
  assert.deepEqual(boardSummary(board), {
    TODO: 4,
    IN_PROGRESS: 4,
    DONE: 6,
    total: 14,
    subtasks: 0,
    overLimit: ["In Progress"],
  });
  assert.equal(boardSummary([{ id: 1, category: "TODO", taskCount: 1, subtaskCount: 2 }, { id: 2, subtaskCount: 3 }]).subtasks, 5);
  // no categories (a board from before R16): first column to do, last done
  const old = [
    { id: 1, name: "A", taskCount: 2 },
    { id: 2, name: "B", taskCount: 1 },
    { id: 3, name: "C" },
  ];
  assert.deepEqual(boardSummary(old), { TODO: 2, IN_PROGRESS: 1, DONE: 0, total: 3, subtasks: 0, overLimit: [] });
  assert.equal(boardSummary().total, 0);
});

test("share is a rounded percent, 0 of nothing is 0", () => {
  assert.equal(share(12, 28), 43);
  assert.equal(share(28, 28), 100);
  assert.equal(share(0, 0), 0);
});

test("sprintPoints uses the commitment, then the selected points, and skips unestimated sprints", () => {
  assert.deepEqual(sprintPoints({ committedPoints: 21, selectedPoints: 25, completedPoints: 8 }), { done: 8, total: 21 });
  assert.deepEqual(sprintPoints({ committedPoints: null, selectedPoints: 13 }), { done: 0, total: 13 });
  assert.equal(sprintPoints({ committedPoints: 0, selectedPoints: 0 }), null);
  assert.equal(sprintPoints(null), null);
});

const today = new Date(2026, 11, 14);
const work = (id, stage, dueDate = null, blocked = false) => ({ task: { id, dueDate, blocked }, stage });

test("dueText words a due day against the user's own day", () => {
  assert.equal(daysToDue(null, today), null);
  assert.equal(dueText(null, today), "");
  assert.equal(dueText("2026-12-12", today), "2 days late");
  assert.equal(dueText("2026-12-13", today), "1 day late");
  assert.equal(dueText("2026-12-14", today), "Today");
  assert.equal(dueText("2026-12-15", today), "Tomorrow");
  assert.equal(dueText("2026-12-20", today), "Dec 20");
  assert.equal(dueText("2027-01-03", today), "Jan 3, 2027");
});

test("workGroups puts late and soon due tasks first, then in progress, then to do", () => {
  const items = [
    work(1, "TODO"),
    work(2, "IN_PROGRESS"),
    work(3, "TODO", "2026-12-21"),
    work(4, "IN_PROGRESS", "2026-12-10"),
    work(5, "TODO", "2026-12-22"),
  ];
  const ids = (groups) => groups.map((group) => [group.id, group.items.map((item) => item.task.id)]);
  assert.deepEqual(ids(workGroups(items, today)), [["soon", [4, 3]], ["progress", [2]], ["todo", [1, 5]]]);
  assert.deepEqual(ids(firstOfGroups(workGroups(items, today), 3)), [["soon", [4, 3]], ["progress", [2]]]);
  assert.deepEqual(workGroups([], today), []);
});

test("workFacts counts late, soon due and blocked tasks and leaves out the zeros", () => {
  const items = [work(1, "TODO", "2026-12-10", true), work(2, "TODO", "2026-12-14"), work(3, "TODO")];
  assert.deepEqual(workFacts(items, today), ["3 tasks assigned to you", "1 late", "1 due soon", "1 blocked"]);
  assert.deepEqual(workFacts([work(1, "TODO")], today), ["1 task assigned to you"]);
  assert.deepEqual(workFacts([], today), ["Nothing assigned to you"]);
});

test("projectProgress follows the running sprint's points, else the project's tasks", () => {
  const board = { TODO: 4, IN_PROGRESS: 1, DONE: 5, total: 10 };
  assert.deepEqual(projectProgress({ board, sprint: { committedPoints: 20, completedPoints: 8 } }), {
    done: 8,
    total: 20,
    unit: "pts",
    bar: { TODO: 12, IN_PROGRESS: 0, DONE: 8, total: 20 },
  });
  assert.equal(projectProgress({ board, sprint: { committedPoints: 5, completedPoints: 8 } }).bar.TODO, 0);
  assert.deepEqual(projectProgress({ board, sprint: null }), { done: 5, total: 10, unit: "tasks", bar: board });
  assert.equal(projectProgress({ board: { total: 0 }, sprint: null }), null);
});

test("projectsByWork puts the projects with the caller's nearest work first", () => {
  const projects = [1, 2, 3, 4].map((id) => ({ project: { id } }));
  const item = (projectId, stage, dueDate) => ({ project: { id: projectId }, stage, task: { id: projectId, dueDate } });
  const items = [item(2, "TODO", null), item(4, "IN_PROGRESS", null), item(3, "TODO", "2026-12-15")];
  const ids = (list) => list.map(({ project }) => project.id);
  assert.deepEqual(ids(projectsByWork(projects, items, new Date(2026, 11, 14))), [3, 4, 2, 1]);
  assert.deepEqual(ids(projectsByWork(projects, [])), [1, 2, 3, 4]);
});

test("setupSteps ticks off what the workspace already has", () => {
  const done = (totals) => setupSteps(totals).map((step) => step.done);
  assert.deepEqual(done({}), [false, false, false, false]);
  // the creator alone isn't "invited people"
  assert.deepEqual(done({ projects: 1, members: 1, teams: 0, tasks: 0 }), [true, false, false, false]);
  assert.deepEqual(done({ projects: 2, members: 3, teams: 1, tasks: 5 }), [true, true, true, true]);
});
