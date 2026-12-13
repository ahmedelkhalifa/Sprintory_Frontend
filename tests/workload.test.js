import test from "node:test";
import assert from "node:assert/strict";
import {
  FROM_WORKLOAD,
  bucketTooltipLines,
  canSeeWorkload,
  dayList,
  isCurrentBucket,
  isFromWorkload,
  isWeekend,
  isWorkloadEmpty,
  nothingPlannedText,
  runTooltipLines,
  startsWeek,
  workloadRuns,
  workloadShare,
  isWorkloadAlert,
  namedWarnings,
  openTasksText,
  peakDayText,
  rangeDays,
  shiftWorkloadRange,
  workloadCardText,
  workloadColumnLabel,
  workloadGranularityOf,
  workloadLevel,
  workloadParams,
  workloadPath,
  workloadRangeLabel,
  workloadWarningText,
} from "../src/utils/workload.js";

const week = (over = {}) => ({
  start: "2027-01-18",
  end: "2027-01-24",
  thisProject: 60,
  otherProjects: 50,
  total: 110,
  level: "OVERALLOCATED",
  peakDates: ["2027-01-21", "2027-01-22", "2027-01-23", "2027-01-24"],
  ...over,
});
const day = (over = {}) => week({ start: "2027-01-21", end: "2027-01-21", peakDates: ["2027-01-21"], ...over });

test("canSeeWorkload: members whose role holds ALLOCATION_VIEW_OWN only", () => {
  assert.equal(canSeeWorkload({ permissions: ["ALLOCATION_VIEW_OWN"] }), true);
  assert.equal(canSeeWorkload({ permissions: ["ALLOCATION_VIEW_ALL", "ALLOCATION_VIEW_OWN"] }), true);
  // a workspace admin outside the project may manage allocations but gets 404 here
  assert.equal(canSeeWorkload({ permissions: ["ALLOCATION_MANAGE", "VIEW_PROJECT"] }), false);
  // a Viewer has none of them
  assert.equal(canSeeWorkload({ permissions: ["VIEW_WORK"] }), false);
});

test("workloadPath: the page beside the allocations", () => {
  assert.equal(workloadPath({ slug: "acme" }, { id: 15 }), "/workspaces/acme/projects/15/workload");
});

test("isFromWorkload: the router state a rebalancing link carries", () => {
  assert.equal(isFromWorkload(FROM_WORKLOAD), true);
  assert.equal(isFromWorkload({ from: "overview" }), false);
  assert.equal(isFromWorkload(null), false);
});

test("workloadGranularityOf: a saved value we know, else Weekly", () => {
  assert.equal(workloadGranularityOf("day"), "day");
  assert.equal(workloadGranularityOf("week"), "week");
  assert.equal(workloadGranularityOf("month"), "week");
  assert.equal(workloadGranularityOf(null), "week");
});

test("workloadParams: both dates or none (the server's default range)", () => {
  assert.deepEqual(workloadParams("week"), { granularity: "week" });
  assert.deepEqual(workloadParams("day", null), { granularity: "day" });
  assert.deepEqual(workloadParams("week", { from: "2027-01-18", to: "2027-03-14" }), {
    granularity: "week",
    from: "2027-01-18",
    to: "2027-03-14",
  });
  assert.deepEqual(workloadParams("week", { from: "2027-01-18" }), { granularity: "week" });
});

test("rangeDays: both ends included", () => {
  assert.equal(rangeDays({ from: "2027-01-18", to: "2027-01-24" }), 7);
  assert.equal(rangeDays({ from: "2027-01-18", to: "2027-01-18" }), 1);
  // the weekly default (56 days) and over a month end and a daylight-saving change
  assert.equal(rangeDays({ from: "2027-01-18", to: "2027-03-14" }), 56);
  assert.equal(rangeDays({ from: "2027-03-20", to: "2027-04-02" }), 14);
});

test("shiftWorkloadRange: moves by the visible length and keeps Monday to Sunday", () => {
  const weekly = { from: "2027-01-18", to: "2027-03-14" };
  assert.deepEqual(shiftWorkloadRange(weekly, 1), { from: "2027-03-15", to: "2027-05-09" });
  assert.deepEqual(shiftWorkloadRange(weekly, -1), { from: "2026-11-23", to: "2027-01-17" });
  const daily = { from: "2027-01-18", to: "2027-02-14" };
  assert.deepEqual(shiftWorkloadRange(daily, 1), { from: "2027-02-15", to: "2027-03-14" });
  assert.deepEqual(shiftWorkloadRange(shiftWorkloadRange(daily, 1), -1), daily);
});

test("workloadRangeLabel: the header's period", () => {
  assert.equal(workloadRangeLabel({ from: "2027-01-18", to: "2027-03-14" }), "18 Jan – 14 Mar 2027");
  assert.equal(workloadRangeLabel({ from: "2026-12-28", to: "2027-01-24" }), "28 Dec 2026 – 24 Jan 2027");
  assert.equal(workloadRangeLabel(null), "");
});

test("workloadLevel / isWorkloadAlert: the server's four levels", () => {
  assert.equal(workloadLevel("OVERALLOCATED").label, "Overallocated");
  assert.equal(workloadLevel("OVERALLOCATED").tone, "error.main");
  assert.equal(workloadLevel("NEAR_FULL").tone, "warning.main");
  assert.equal(workloadLevel("NOT_ALLOCATED").label, "Not allocated");
  assert.equal(workloadLevel("NORMAL").label, "");
  assert.equal(workloadLevel("SOMETHING_NEW").label, "");
  assert.equal(isWorkloadAlert("NEAR_FULL"), true);
  assert.equal(isWorkloadAlert("OVERALLOCATED"), true);
  assert.equal(isWorkloadAlert("NORMAL"), false);
  assert.equal(isWorkloadAlert("NOT_ALLOCATED"), false);
});

test("workloadColumnLabel: a week's dates on one line, a day's number with its weekday and month", () => {
  assert.equal(workloadColumnLabel(week(), "week").title, "18 – 24 Jan");
  assert.equal(workloadColumnLabel(week({ start: "2026-12-28", end: "2027-01-03" }), "week").title, "28 Dec – 3 Jan");
  // a clipped one-day week at the range's edge
  assert.equal(workloadColumnLabel(week({ start: "2027-01-24", end: "2027-01-24" }), "week").title, "24 Jan");
  assert.deepEqual(workloadColumnLabel(day(), "day"), {
    title: "21",
    weekday: "Thu",
    month: "Jan",
    full: "Thu 21 Jan",
  });
});

test("isCurrentBucket: the column holding today", () => {
  assert.equal(isCurrentBucket(week(), "2027-01-20"), true);
  assert.equal(isCurrentBucket(week(), "2027-01-18"), true);
  assert.equal(isCurrentBucket(week(), "2027-01-25"), false);
  assert.equal(isCurrentBucket(week(), null), false);
});

test("isWeekend: Saturdays and Sundays", () => {
  assert.equal(isWeekend("2027-01-23"), true);
  assert.equal(isWeekend("2027-01-24"), true);
  assert.equal(isWeekend("2027-01-25"), false);
  assert.equal(startsWeek("2027-01-25"), true);
  assert.equal(startsWeek("2027-01-24"), false);
});

test("isWorkloadEmpty / nothingPlannedText: a person with nothing in the range", () => {
  const none = week({ total: 0, level: "NOT_ALLOCATED" });
  assert.equal(isWorkloadEmpty({ buckets: [none, none] }), true);
  assert.equal(isWorkloadEmpty({ buckets: [none, week()] }), false);
  assert.equal(nothingPlannedText("week", 8), "Nothing planned in these 8 weeks");
  assert.equal(nothingPlannedText("day", 28), "Nothing planned in these 28 days");
  assert.equal(nothingPlannedText("week", 1), "Nothing planned this week");
});

test("workloadShare: the split, only when other projects count", () => {
  assert.equal(workloadShare({ thisProject: 60, otherProjects: 50 }), "60% here, 50% elsewhere");
  assert.equal(workloadShare({ thisProject: 60, otherProjects: 0 }), "");
  assert.equal(workloadShare({ thisProject: 0, otherProjects: 40 }), "all elsewhere");
});

test("workloadRuns: days in a row with the same numbers become one run", () => {
  const d = (start, total, level, thisProject = total, otherProjects = 0) =>
    day({ start, end: start, total, level, thisProject, otherProjects, peakDates: [start] });
  const runs = workloadRuns([
    d("2027-01-18", 60, "NORMAL"),
    d("2027-01-19", 60, "NORMAL"),
    d("2027-01-20", 90, "NEAR_FULL"),
    d("2027-01-21", 90, "NEAR_FULL"),
    d("2027-01-22", 90, "NEAR_FULL", 40, 50),
    d("2027-01-23", 120, "OVERALLOCATED"),
    d("2027-01-24", 0, "NOT_ALLOCATED"),
  ]);
  // the same total with a different split starts a new run
  assert.deepEqual(
    runs.map(({ index, count, start, end }) => [index, count, start, end]),
    [
      [0, 2, "2027-01-18", "2027-01-19"],
      [2, 2, "2027-01-20", "2027-01-21"],
      [4, 1, "2027-01-22", "2027-01-22"],
      [5, 1, "2027-01-23", "2027-01-23"],
      [6, 1, "2027-01-24", "2027-01-24"],
    ],
  );
  assert.deepEqual(runTooltipLines(runs[1], "day"), [
    "20 Jan – 21 Jan 2027",
    "Near full",
    "This project 90% + other projects 0% = 90%",
  ]);
  assert.deepEqual(runTooltipLines(runs[0], "day"), ["18 Jan – 19 Jan 2027", "This project 60% + other projects 0% = 60%"]);
  assert.deepEqual(runTooltipLines(runs[3], "day")[0], "Sat 23 Jan 2027");
});

test("dayList: days in a row become one stretch", () => {
  assert.equal(dayList(["2027-01-21"]), "21 Jan");
  assert.equal(dayList(["2027-01-21", "2027-01-22", "2027-01-23"]), "21 Jan – 23 Jan");
  assert.equal(dayList(["2027-01-21", "2027-01-22", "2027-01-24"]), "21 Jan – 22 Jan, 24 Jan");
  assert.equal(dayList(["2027-01-31", "2027-02-01"]), "31 Jan – 1 Feb");
  assert.equal(dayList([]), "");
});

test("peakDayText: one highest day, or tied days with the first one's split", () => {
  assert.equal(peakDayText(week({ peakDates: ["2027-01-21"] })), "Highest day: Thu 21 Jan");
  assert.equal(peakDayText(week()), "Highest on 4 days (21 Jan – 24 Jan); the split is from 21 Jan");
  assert.equal(peakDayText(week({ peakDates: [] })), "");
});

test("bucketTooltipLines: period, level, split and the weekly highest day", () => {
  assert.deepEqual(bucketTooltipLines(week(), "week"), [
    "18 Jan – 24 Jan 2027",
    "Overallocated",
    "This project 60% + other projects 50% = 110%",
    "Highest on 4 days (21 Jan – 24 Jan); the split is from 21 Jan",
  ]);
  assert.deepEqual(bucketTooltipLines(day({ thisProject: 40, otherProjects: 0, total: 40, level: "NORMAL" }), "day"), [
    "Thu 21 Jan 2027",
    "This project 40% + other projects 0% = 40%",
  ]);
  assert.deepEqual(bucketTooltipLines(week({ thisProject: 0, otherProjects: 0, total: 0, level: "NOT_ALLOCATED" }), "week"), [
    "18 Jan – 24 Jan 2027",
    "Not allocated",
  ]);
});

test("openTasksText: the current count, as context", () => {
  assert.equal(openTasksText(0), "No open tasks");
  assert.equal(openTasksText(1), "1 open task");
  assert.equal(openTasksText(7), "7 open tasks");
});

test("workloadWarningText / namedWarnings: the period, the peak and the person's name", () => {
  const warning = { userId: 7, from: "2027-01-21", to: "2027-01-24", peak: 110 };
  assert.equal(workloadWarningText(warning), "Over 100% from 21 Jan to 24 Jan 2027, at most 110%");
  assert.equal(workloadWarningText({ ...warning, to: "2027-01-21" }), "Over 100% on 21 Jan 2027, at most 110%");
  const data = {
    people: [{ userId: 7, name: "Damir Gabaidullin", openTasks: 7, buckets: [] }],
    warnings: [warning, { userId: 99, from: "2027-01-22", to: "2027-01-22", peak: 120 }],
  };
  assert.deepEqual(namedWarnings(data), [
    { ...warning, name: "Damir Gabaidullin", text: "Over 100% from 21 Jan to 24 Jan 2027, at most 110%" },
  ]);
  assert.deepEqual(namedWarnings(null), []);
});

test("workloadCardText: ALL count and top three, OWN peak, nothing without workload access", () => {
  const top = [{ userId: 7, name: "Damir Gabaidullin", total: 110, level: "OVERALLOCATED" }];
  assert.deepEqual(workloadCardText({ workloadScope: "ALL", overallocatedCount: 1, topLoadedThisWeek: top }), {
    scope: "ALL",
    link: "Workload",
    warning: "1 person is overallocated in the next 8 weeks",
    top,
  });
  assert.equal(workloadCardText({ workloadScope: "ALL", overallocatedCount: 3, topLoadedThisWeek: [] }).warning,
    "3 people are overallocated in the next 8 weeks");
  // no warning line at 0
  assert.equal(workloadCardText({ workloadScope: "ALL", overallocatedCount: 0, topLoadedThisWeek: [] }).warning, "");
  assert.deepEqual(workloadCardText({ workloadScope: "OWN", myPeakNext8Weeks: { total: 110, level: "OVERALLOCATED" } }), {
    scope: "OWN",
    link: "My workload",
    peak: { total: 110, level: "OVERALLOCATED" },
  });
  // no workload access, or an older backend without the fields
  assert.equal(workloadCardText({ workloadScope: null }), null);
  assert.equal(workloadCardText({ scope: "ALL", allocatedThisWeek: 2 }), null);
  assert.equal(workloadCardText(null), null);
});
