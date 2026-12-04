import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  defaultTimeRange,
  entryCountLabel,
  entryTask,
  groupTimeEntries,
  hasTimeFilters,
  isEmptyReport,
  isOwnEntry,
  lastPageIfPast,
  timeReportParams,
  userOptions,
  validateTimeRange,
} from "../src/utils/timeReport.js";

test("addDays moves on the calendar, over months, years and leap days", () => {
  assert.equal(addDays("2026-12-01", -13), "2026-11-18");
  assert.equal(addDays("2026-01-05", -10), "2025-12-26");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.equal(addDays("2026-03-29", 1), "2026-03-30"); // a daylight-saving weekend somewhere
});

test("the default period is the last 14 days including today", () => {
  assert.deepEqual(defaultTimeRange("2026-12-01"), { from: "2026-11-18", to: "2026-12-01" });
  assert.deepEqual(defaultTimeRange("2026-11-30"), { from: "2026-11-17", to: "2026-11-30" }); // the backend doc's example
});

test("validateTimeRange refuses missing, impossible and inverted dates", () => {
  assert.equal(validateTimeRange({ from: "2026-11-17", to: "2026-11-30" }), "");
  assert.equal(validateTimeRange({ from: "2026-11-30", to: "2026-11-30" }), "");
  assert.equal(validateTimeRange({ from: "", to: "2026-11-30" }), "Choose both dates.");
  assert.equal(validateTimeRange({ from: "2026-02-30", to: "2026-03-01" }), "Choose both dates.");
  assert.equal(validateTimeRange({ from: "30/11/2026", to: "2026-12-01" }), "Choose both dates.");
  assert.match(validateTimeRange({ from: "2026-12-01", to: "2026-11-30" }), /can't be after/);
});

test("timeReportParams leaves blank filters out and always sends the dates and the page", () => {
  const base = { from: "2026-11-17", to: "2026-11-30" };
  assert.deepEqual(timeReportParams(base), { ...base, page: 0, size: 50 });
  assert.deepEqual(
    timeReportParams({ ...base, q: "  valid ", sprintId: "4", milestoneId: "2", userId: 8, page: 2, size: 1 }),
    { userId: 8, q: "valid", sprintId: "4", milestoneId: "2", ...base, page: 2, size: 1 },
  );
  const blank = timeReportParams({ ...base, q: "   ", sprintId: "", milestoneId: "", userId: null });
  assert.deepEqual(Object.keys(blank).sort(), ["from", "page", "size", "to"]);
});

test("hasTimeFilters looks at the task search, sprint and milestone only", () => {
  assert.equal(hasTimeFilters({ q: " ", sprintId: "", milestoneId: "" }), false);
  assert.equal(hasTimeFilters({ q: "abc" }), true);
  assert.equal(hasTimeFilters({ sprintId: "3" }), true);
  assert.equal(hasTimeFilters({ milestoneId: "1" }), true);
});

const entry = (id, taskId, workDate, minutes, userId = 8) => ({
  id,
  taskId,
  taskKey: `MOB-${taskId}`,
  taskTitle: `Task ${taskId}`,
  user: { id: userId, name: "Alex Smith" },
  workDate,
  minutes,
  note: null,
});

const report = {
  entries: {
    content: [entry(5, 42, "2026-11-28", 30), entry(4, 43, "2026-11-28", 60), entry(3, 42, "2026-11-27", 90)],
    page: 0,
    size: 3,
    totalElements: 6,
    totalPages: 2,
  },
  totalMinutes: 480,
  byUser: [{ user: { id: 8, name: "Alex Smith" }, totalMinutes: 480 }],
  byTask: [
    { taskId: 42, taskKey: "MOB-42", taskTitle: "Task 42", totalMinutes: 300 },
    { taskId: 43, taskKey: "MOB-43", taskTitle: "Task 43", totalMinutes: 120 },
    { taskId: 44, taskKey: "MOB-44", taskTitle: "Task 44", totalMinutes: 60 },
  ],
  byDay: [
    { workDate: "2026-11-28", totalMinutes: 200 },
    { workDate: "2026-11-27", totalMinutes: 180 },
    { workDate: "2026-11-26", totalMinutes: 100 },
  ],
};

test("groupTimeEntries by task keeps every group with its full total and the page's entries", () => {
  const groups = groupTimeEntries(report, "task");
  assert.deepEqual(
    groups.map((g) => [g.taskKey, g.totalMinutes, g.entries.map((e) => e.id)]),
    [
      ["MOB-42", 300, [5, 3]],
      ["MOB-43", 120, [4]],
      ["MOB-44", 60, []], // all of its entries are on another page
    ],
  );
  // the group totals are the report's, never summed from the page
  assert.equal(groups.reduce((sum, g) => sum + g.totalMinutes, 0), 480);
});

test("groupTimeEntries by day groups by work date, newest first", () => {
  const groups = groupTimeEntries(report, "day");
  assert.deepEqual(
    groups.map((g) => [g.workDate, g.totalMinutes, g.entries.map((e) => e.id)]),
    [
      ["2026-11-28", 200, [5, 4]],
      ["2026-11-27", 180, [3]],
      ["2026-11-26", 100, []],
    ],
  );
  assert.equal(groups.reduce((sum, g) => sum + g.totalMinutes, 0), report.totalMinutes);
});

test("an entry the totals don't list still shows, in a group of its own", () => {
  const odd = { ...report, byTask: report.byTask.slice(1) };
  const groups = groupTimeEntries(odd, "task");
  const extra = groups.at(-1);
  assert.equal(extra.taskKey, "MOB-42");
  assert.equal(extra.totalMinutes, null);
  assert.deepEqual(extra.entries.map((e) => e.id), [5, 3]);
});

test("groupTimeEntries copes with no report", () => {
  assert.deepEqual(groupTimeEntries(null, "task"), []);
  assert.deepEqual(groupTimeEntries({ entries: { content: [] } }, "day"), []);
});

test("userOptions lists the authors and keeps the chosen person even without entries", () => {
  const byUser = [
    { user: { id: 1, name: "Ana" }, totalMinutes: 60 },
    { user: { id: 2, name: "Bo" }, totalMinutes: 30 },
  ];
  assert.deepEqual(userOptions(byUser, null), [{ id: 1, name: "Ana" }, { id: 2, name: "Bo" }]);
  assert.deepEqual(userOptions(byUser, { id: 2, name: "Bo" }).length, 2);
  assert.deepEqual(userOptions(byUser, { id: 9, name: "Cy" }).at(-1), { id: 9, name: "Cy" });
  assert.deepEqual(userOptions(undefined, { id: 9, name: "Cy" }), [{ id: 9, name: "Cy" }]);
});

test("isEmptyReport and lastPageIfPast tell an empty period from a page past the end", () => {
  assert.equal(isEmptyReport({ entries: { totalElements: 0 } }), true);
  assert.equal(isEmptyReport(report), false);
  assert.equal(isEmptyReport(null), true);
  const past = { entries: { content: [], totalElements: 51, totalPages: 2 } };
  assert.equal(lastPageIfPast(past, 3), 1);
  assert.equal(lastPageIfPast(past, 0), null);
  assert.equal(lastPageIfPast({ entries: { content: [], totalElements: 0, totalPages: 0 } }, 2), null);
  assert.equal(lastPageIfPast(report, 1), null);
});

test("only the caller's own entries are theirs to change", () => {
  assert.equal(isOwnEntry(entry(1, 1, "2026-11-28", 5, 8), 8), true);
  assert.equal(isOwnEntry(entry(1, 1, "2026-11-28", 5, 9), 8), false);
  assert.equal(isOwnEntry(entry(1, 1, "2026-11-28", 5, 8), undefined), false);
});

test("entryTask and entryCountLabel", () => {
  assert.deepEqual(entryTask(entry(1, 42, "2026-11-28", 5)), { id: 42, key: "MOB-42", title: "Task 42", parentTaskId: null });
  assert.equal(entryCountLabel(1), "1 entry");
  assert.equal(entryCountLabel(12), "12 entries");
});
