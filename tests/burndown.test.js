import test from "node:test";
import assert from "node:assert/strict";
import {
  chartRows,
  dayLabel,
  idealTodayText,
  linkedOptions,
  loadOptions,
  remainingText,
  saveOptions,
  scopeChangeText,
  scopeText,
  sprintFactsText,
  startedSprints,
  todayIndex,
  unestimatedText,
  weekendBands,
} from "../src/utils/burndown.js";

const dates = ["2026-12-04", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"];

test("options default, persist and survive broken storage", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const saved = new Map();
  const setStorage = (value) => Object.defineProperty(globalThis, "localStorage", { value, configurable: true });
  try {
    setStorage({ getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) });
    assert.deepEqual(loadOptions(), { unit: "points", days: "working" });
    saveOptions({ unit: "tasks", days: "calendar" });
    assert.deepEqual(loadOptions(), { unit: "tasks", days: "calendar" });
    setStorage(undefined);
    assert.doesNotThrow(() => saveOptions({ unit: "tasks", days: "calendar" }));
    assert.deepEqual(loadOptions(), { unit: "points", days: "working" });
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("linkedOptions: a link's unit and days win over the saved choice, bad or missing ones keep it", () => {
  const saved = { unit: "tasks", days: "calendar" };
  assert.deepEqual(linkedOptions(new URLSearchParams("sprint=4&unit=points&days=working"), saved), {
    unit: "points",
    days: "working",
  });
  assert.deepEqual(linkedOptions(new URLSearchParams("days=working"), saved), { unit: "tasks", days: "working" });
  assert.deepEqual(linkedOptions(new URLSearchParams("sprint=4"), saved), saved);
  assert.deepEqual(linkedOptions(new URLSearchParams("unit=hours&days=WORKING"), saved), saved);
});

test("only started sprints: active first, then the latest ended", () => {
  const result = startedSprints(
    [{ id: 1, status: "PLANNED" }, { id: 2, status: "ACTIVE" }],
    [
      { id: 3, status: "COMPLETED", completedAt: "2026-10-01T00:00:00Z" },
      { id: 4, status: "CANCELLED", completedAt: "2026-11-01T00:00:00Z" },
    ],
  );
  assert.deepEqual(result.map((s) => s.id), [2, 4, 3]);
});

test("rows keep zero and null apart", () => {
  const rows = chartRows({ dates: ["a", "b"], ideal: [1, 0], actual: [0, null], scopeChanges: [null, 0] });
  assert.equal(rows[0].actual, 0);
  assert.equal(rows[1].actual, null);
});

test("Start point, today and weekend shading", () => {
  assert.equal(dayLabel(dates, 0), "Start");
  assert.equal(dayLabel(dates, 1), "4 Dec");
  assert.equal(todayIndex(dates, "2026-12-04"), 1);
  assert.equal(todayIndex(dates, "2027-01-01"), null);
  assert.deepEqual(weekendBands(dates), [{ from: 1, to: 2 }, { from: 2, to: 3 }]);
});

test("texts", () => {
  assert.equal(scopeChangeText(3, "POINTS"), "+3 pts");
  assert.equal(scopeChangeText(-2, "POINTS"), "−2 pts");
  assert.equal(scopeChangeText(1, "TASKS"), "+1 task");
  assert.equal(scopeChangeText(0, "TASKS"), null);
  assert.equal(scopeChangeText(null, "TASKS"), null);
  assert.equal(unestimatedText(1), "1 task has no estimate and is not counted");
});

// a running sprint four days in: 27 of 38 points left, 22.5 on the ideal line
const running = {
  sprintStatus: "ACTIVE", unit: "POINTS", days: "CALENDAR", today: "2026-12-06", dates, ideal: [35, 30, 26, 22.5, 18],
  summary: { committed: 35, currentScope: 38, scopeChange: 3, done: 11, remaining: 27, daysLeft: 9 },
};

test("summary line: the work left, the ideal line today, done and scope", () => {
  assert.deepEqual(remainingText(running), { value: "27", text: "pts left" });
  assert.equal(idealTodayText(running), "22.5 pts should be left by today");
  assert.equal(scopeText(running), "11 of 38 pts done · 35 committed at the start, +3 since");

  const ended = { ...running, sprintStatus: "COMPLETED", unit: "TASKS", summary: { ...running.summary, remaining: 1 } };
  assert.deepEqual(remainingText(ended), { value: "1", text: "task left at the end" });
  assert.equal(idealTodayText(ended), "");
  assert.deepEqual(remainingText({ ...running, summary: { ...running.summary, remaining: 0 } }), { value: "", text: "All work done" });
  assert.deepEqual(remainingText({ ...running, summary: { remaining: 0, currentScope: 0 } }), { value: "0", text: "pts left" });

  // past the last day of the chart, or imported from Jira (nothing committed, no ideal line)
  assert.equal(idealTodayText({ ...running, today: "2027-01-01" }), "");
  assert.equal(idealTodayText({ ...running, ideal: dates.map(() => null) }), "");
  assert.equal(scopeText({ unit: "POINTS", summary: { committed: null, currentScope: 8, scopeChange: null, done: 5 } }), "5 of 8 pts done");
});

test("the facts under the sprint's name", () => {
  const sprint = { status: "ACTIVE", startDate: "2026-12-04", endDate: "2026-12-15" };
  assert.equal(sprintFactsText(sprint, null), "Dec 4 – 15, 2026");
  assert.equal(sprintFactsText(sprint, running), "Dec 4 – 15, 2026 · 9 days left");
  const working = (daysLeft) => ({ ...running, days: "WORKING", summary: { ...running.summary, daysLeft } });
  assert.equal(sprintFactsText(sprint, working(7)), "Dec 4 – 15, 2026 · 7 working days left");
  assert.equal(sprintFactsText(sprint, { ...working(0), today: "2026-12-15" }), "Dec 4 – 15, 2026 · Last day today");
  const ended = { ...sprint, status: "COMPLETED", completedAt: "2026-12-11T14:02:11Z" };
  assert.equal(sprintFactsText(ended, null), "Dec 4 – 15, 2026 · Ended Dec 11, 4 days early");
});
