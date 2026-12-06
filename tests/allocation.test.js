import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOCATION_STATUS,
  allocationCountText,
  allocationDate,
  allocationEndText,
  allocationStatus,
  allocationFormValues,
  allocationLabel,
  allocationLoadLine,
  allocationLoadParams,
  allocationPeriod,
  allocationRequest,
  allocationUpdateRequest,
  allocationUserParam,
  allocationWarningText,
  allocationsPath,
  canSeeAllocations,
  currentPercentTone,
  deleteAllocationQuestion,
  isPastAllocation,
  parsePercent,
  teamCapacityText,
  validateAllocation,
  visiblePeople,
} from "../src/utils/allocation.js";

const damir = { id: 7, name: "Damir Gabaidullin" };
const allocation = (over = {}) => ({
  id: 31,
  projectId: 15,
  user: damir,
  task: null,
  percent: 60,
  startDate: "2027-01-05",
  endDate: "2027-01-30",
  note: null,
  ...over,
});
const values = (over = {}) => ({
  userId: 7,
  percent: "60",
  startDate: "2027-01-05",
  endDate: "2027-01-30",
  untilFurtherNotice: false,
  note: "",
  ...over,
});

test("only people with one of the three permissions see allocations (never a Viewer)", () => {
  assert.equal(canSeeAllocations({ permissions: ["VIEW_PROJECT", "VIEW_WORK"] }), false);
  assert.equal(canSeeAllocations({ permissions: ["ALLOCATION_VIEW_OWN"] }), true);
  assert.equal(canSeeAllocations({ permissions: ["ALLOCATION_MANAGE"] }), true);
  assert.equal(canSeeAllocations(null), false);
});

test("the page url, with ?user= for one person", () => {
  const ws = { slug: "acme" };
  assert.equal(allocationsPath(ws, { id: 15 }), "/workspaces/acme/projects/15/allocations");
  assert.equal(allocationsPath(ws, { id: 15 }, 7), "/workspaces/acme/projects/15/allocations?user=7");
  assert.equal(allocationUserParam("7"), 7);
  assert.equal(allocationUserParam("abc"), null);
  assert.equal(allocationUserParam("0"), null);
  assert.equal(allocationUserParam(null), null);
});

test("periods: same year, across years, one day and until further notice", () => {
  assert.equal(allocationDate("2027-01-05"), "5 Jan 2027");
  assert.equal(allocationPeriod({ startDate: "2027-01-05", endDate: "2027-01-30" }), "5 Jan – 30 Jan 2027");
  assert.equal(allocationPeriod({ startDate: "2026-12-28", endDate: "2027-01-05" }), "28 Dec 2026 – 5 Jan 2027");
  assert.equal(allocationPeriod({ startDate: "2027-01-05", endDate: "2027-01-05" }), "5 Jan 2027");
  assert.equal(allocationPeriod({ startDate: "2027-01-05", endDate: null }), "from 5 Jan 2027, until further notice");
  assert.equal(allocationLabel(allocation()), "60% · 5 Jan – 30 Jan 2027");
});

test("past allocations and the delete question", () => {
  assert.equal(isPastAllocation(allocation({ endDate: "2026-12-01" }), "2026-12-04"), true);
  assert.equal(isPastAllocation(allocation({ endDate: "2026-12-04" }), "2026-12-04"), false);
  assert.equal(isPastAllocation(allocation({ endDate: null }), "2030-01-01"), false);
  assert.equal(deleteAllocationQuestion(allocation()), "Remove Damir Gabaidullin's allocation of 60% (5 Jan – 30 Jan 2027)?");
  assert.equal(
    deleteAllocationQuestion(allocation({ percent: 25, task: { id: 230, key: "MOB-42", title: "Fix login" } })),
    "Remove Damir Gabaidullin's allocation of 25% on MOB-42 (5 Jan – 30 Jan 2027)?",
  );
});

test("allocationStatus: planned before its start, ended after its end, otherwise active", () => {
  const today = "2027-01-10";
  assert.equal(allocationStatus(allocation({ startDate: "2027-01-11" }), today), "PLANNED");
  assert.equal(allocationStatus(allocation({ startDate: "2027-01-01", endDate: "2027-01-09" }), today), "ENDED");
  // both ends count as running
  assert.equal(allocationStatus(allocation({ startDate: "2027-01-10", endDate: "2027-01-30" }), today), "ACTIVE");
  assert.equal(allocationStatus(allocation({ startDate: "2027-01-01", endDate: "2027-01-10" }), today), "ACTIVE");
  assert.equal(allocationStatus(allocation({ startDate: "2027-01-01", endDate: null }), today), "ACTIVE");
  assert.equal(ALLOCATION_STATUS.ACTIVE.label, "Active");
  assert.equal(ALLOCATION_STATUS.ACTIVE.tone, "success.main");
});

test("allocationEndText: the end date, or Ongoing", () => {
  assert.equal(allocationEndText(allocation()), "30 Jan 2027");
  assert.equal(allocationEndText(allocation({ endDate: null })), "Ongoing");
});

test("allocationCountText: how many allocations a person has", () => {
  assert.equal(allocationCountText(0), "No allocations yet");
  assert.equal(allocationCountText(1), "1 allocation period");
  assert.equal(allocationCountText(3), "3 allocation periods");
});

test("currentPercentTone: none at 0, green up to 80%, amber from 81%", () => {
  assert.equal(currentPercentTone(0), null);
  assert.equal(currentPercentTone(undefined), null);
  assert.equal(currentPercentTone(60), "success.main");
  assert.equal(currentPercentTone(80), "success.main");
  assert.equal(currentPercentTone(81), "warning.main");
  assert.equal(currentPercentTone(100), "warning.main");
});

test("?user= shows only that person", () => {
  const people = [{ user: damir }, { user: { id: 8, name: "Amir" } }];
  assert.equal(visiblePeople(people).length, 2);
  assert.deepEqual(visiblePeople(people, 8).map((p) => p.user.id), [8]);
  assert.deepEqual(visiblePeople(people, 99), []);
});

test("a new allocation starts today, a task's dates are suggested when it has both", () => {
  assert.deepEqual(allocationFormValues({ today: "2026-12-04", userId: 7 }), {
    userId: 7, percent: "", startDate: "2026-12-04", endDate: "", untilFurtherNotice: true, note: "",
  });
  const task = { startDate: "2027-02-01", dueDate: "2027-02-14" };
  const suggested = allocationFormValues({ today: "2026-12-04", task });
  assert.equal(suggested.startDate, "2027-02-01");
  assert.equal(suggested.endDate, "2027-02-14");
  assert.equal(suggested.untilFurtherNotice, false);
  // only one of the dates: nothing to suggest
  assert.equal(allocationFormValues({ today: "2026-12-04", task: { startDate: "2027-02-01" } }).startDate, "2026-12-04");
  const edit = allocationFormValues({ allocation: allocation({ endDate: null, note: "Release" }) });
  assert.deepEqual(edit, { userId: 7, percent: "60", startDate: "2027-01-05", endDate: "", untilFurtherNotice: true, note: "Release" });
});

test("percent is a whole number from 1 to 100", () => {
  assert.equal(parsePercent("60"), 60);
  assert.equal(parsePercent(" 100 "), 100);
  for (const bad of ["0", "101", "abc", "60.5", "-5", ""]) assert.equal(parsePercent(bad), null, bad);
});

test("validation: person, percent, dates and note", () => {
  assert.deepEqual(validateAllocation(values()), {});
  assert.deepEqual(validateAllocation(values({ userId: "" }), { needsUser: true }), { userId: "Choose a person." });
  assert.equal(validateAllocation(values({ percent: "0" })).percent, "Enter a whole number from 1 to 100.");
  assert.equal(validateAllocation(values({ percent: "101" })).percent, "Enter a whole number from 1 to 100.");
  assert.equal(validateAllocation(values({ percent: "abc" })).percent, "Enter a whole number from 1 to 100.");
  assert.equal(validateAllocation(values({ startDate: "" })).startDate, "Choose the start date.");
  assert.equal(validateAllocation(values({ endDate: "2027-01-04" })).endDate, "The end date must be on or after the start date.");
  assert.deepEqual(validateAllocation(values({ endDate: "2027-01-05" })), {}); // one day
  assert.deepEqual(validateAllocation(values({ endDate: "", untilFurtherNotice: true })), {});
  assert.equal(validateAllocation(values({ endDate: "" })).endDate, "Choose the end date, or tick Until further notice.");
  assert.equal(validateAllocation(values({ note: "x".repeat(201) })).note, "Use at most 200 characters.");
});

test("request bodies: an open end and a blank note are null; create adds the person and the task", () => {
  assert.deepEqual(allocationUpdateRequest(values({ untilFurtherNotice: true, note: "  " })), {
    percent: 60, startDate: "2027-01-05", endDate: null, note: null,
  });
  assert.deepEqual(allocationRequest(values({ userId: "7", note: " Release crunch " }), 230), {
    userId: 7, taskId: 230, percent: 60, startDate: "2027-01-05", endDate: "2027-01-30", note: "Release crunch",
  });
  assert.equal(allocationRequest(values()).taskId, null);
});

test("the load check asks only with complete values", () => {
  assert.equal(allocationLoadParams(values({ percent: "" })), null);
  assert.equal(allocationLoadParams(values({ userId: "" })), null);
  assert.deepEqual(allocationLoadParams(values({ untilFurtherNotice: true, note: "x".repeat(300) })), {
    userId: 7, startDate: "2027-01-05", percent: 60,
  });
  assert.deepEqual(allocationLoadParams(values(), { taskId: 230, excludeAllocationId: 31 }), {
    userId: 7, startDate: "2027-01-05", endDate: "2027-01-30", percent: 60, taskId: 230, excludeAllocationId: 31,
  });
});

test("the total line names no project and highlights over 100%", () => {
  const load = { startDate: "2027-01-05", endDate: "2027-01-30", peakDate: "2027-01-19", thisProject: 60, otherProjects: 50, total: 110 };
  assert.deepEqual(allocationLoadLine(load), {
    text: "This project 60% + other projects 50% = 110%",
    on: "on 19 Jan 2027",
    over: true,
  });
  const oneDay = allocationLoadLine({ ...load, endDate: "2027-01-05", peakDate: "2027-01-05", otherProjects: 0, total: 60 });
  assert.equal(oneDay.on, "");
  assert.equal(oneDay.over, false);
  assert.equal(allocationLoadLine(null), null);
});

test("task-share warnings in words", () => {
  assert.equal(
    allocationWarningText({ code: "NO_PROJECT_ALLOCATION", date: "2027-01-05", taskTotal: 25, projectPercent: 0 }, "Amir"),
    "Amir has no project allocation on 5 Jan 2027. Task allocations are part of the project allocation.",
  );
  assert.equal(
    allocationWarningText({ code: "EXCEEDS_PROJECT_ALLOCATION", date: "2027-01-12", taskTotal: 50, projectPercent: 40 }, "Amir"),
    "Amir's task allocations add up to 50% on 12 Jan 2027, but the project allocation is 40%.",
  );
  assert.equal(allocationWarningText({ code: "SOMETHING_NEW" }), "");
});

test("the Team capacity card: a count for managers, the caller's share for others", () => {
  assert.deepEqual(teamCapacityText({ scope: "ALL", allocatedThisWeek: 4 }), {
    value: "4", label: "people allocated this week", button: "Allocations",
  });
  assert.equal(teamCapacityText({ scope: "ALL", allocatedThisWeek: 1 }).label, "person allocated this week");
  assert.deepEqual(teamCapacityText({ scope: "OWN", myAllocationThisWeek: 60 }), {
    value: "60%", label: "My allocation this week", button: "My allocations",
  });
  assert.equal(teamCapacityText({ scope: "OWN", myAllocationThisWeek: null }).value, "0%");
  assert.equal(teamCapacityText(null), null);
});
