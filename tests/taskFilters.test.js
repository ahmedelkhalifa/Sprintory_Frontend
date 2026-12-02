import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_TASK_FILTERS,
  NO_MILESTONE_VALUE,
  countSetFilters,
  countTaskFilters,
  hasTaskFilters,
  pickedLabel,
  taskFilterParams,
} from "../src/utils/taskFilters.js";

test("taskFilterParams: nothing set sends no filter", () => {
  assert.deepEqual(taskFilterParams(EMPTY_TASK_FILTERS), {});
  assert.equal(hasTaskFilters(EMPTY_TASK_FILTERS), false);
  assert.equal(countTaskFilters(EMPTY_TASK_FILTERS), 0);
});

test("taskFilterParams: trims the search and drops a blank one", () => {
  assert.deepEqual(taskFilterParams({ ...EMPTY_TASK_FILTERS, q: "  mob-4 " }), { q: "mob-4" });
  assert.deepEqual(taskFilterParams({ ...EMPTY_TASK_FILTERS, q: "   " }), {});
});

test("taskFilterParams: sends only the filters that are set", () => {
  const filters = { ...EMPTY_TASK_FILTERS, type: "BUG", assigneeId: 7, statusId: 12, label: "backend" };
  assert.deepEqual(taskFilterParams(filters), { type: "BUG", assigneeId: 7, statusId: 12, label: "backend" });
  assert.equal(countTaskFilters(filters), 4);
  assert.equal(hasTaskFilters(filters), true);
});

// the Board and Backlog's Filter window groups (TaskFilterBar)
const BOARD_GROUPS = ["assigneeId", "type", "priority", "statusId", "label", "milestoneId", "blockedOnly"].map((id) => ({ id }));

test("countSetFilters: the Filter button counts its own groups, leaving the search out", () => {
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, q: "login" }, BOARD_GROUPS), 0);
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, q: "login", type: "BUG", assigneeId: 7 }, BOARD_GROUPS), 2);
});

test("countSetFilters counts the Board's milestone filter, its No milestone choice too", () => {
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, milestoneId: 4 }, BOARD_GROUPS), 1);
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, milestoneId: NO_MILESTONE_VALUE, type: "BUG" }, BOARD_GROUPS), 2);
  // on the milestone's own page the group is hidden, so its value doesn't count
  const withoutMilestone = BOARD_GROUPS.filter(({ id }) => id !== "milestoneId");
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, milestoneId: 4 }, withoutMilestone), 0);
});

test("countSetFilters counts the Timeline's groups too (milestone, sprint)", () => {
  const groups = ["assigneeId", "milestoneId", "type", "statusId", "sprintId"].map((id) => ({ id }));
  assert.equal(countSetFilters({ milestoneId: 4, sprintId: 2, assigneeId: null, hideDone: true }, groups), 2);
  assert.equal(countSetFilters({ type: "" }, groups), 0);
});

test("pickedLabel: the picked option's name, or empty", () => {
  const group = { options: [{ value: 7, label: "Alex Morgan" }, { value: 9, label: "Sarah Chen" }] };
  assert.equal(pickedLabel(group, 9), "Sarah Chen");
  assert.equal(pickedLabel(group, null), "");
  assert.equal(pickedLabel(group, 42), ""); // e.g. someone no longer in the project
});

test("taskFilterParams: every filter together", () => {
  const filters = { q: "login", assigneeId: 3, type: "STORY", priority: "HIGH", statusId: 2, label: "R09" };
  assert.deepEqual(taskFilterParams(filters), filters);
  assert.equal(countTaskFilters(filters), 6);
});

test("taskFilterParams: Blocked only is sent as blockedOnly=true, and only when on", () => {
  assert.deepEqual(taskFilterParams({ ...EMPTY_TASK_FILTERS, blockedOnly: true }), { blockedOnly: true });
  assert.deepEqual(taskFilterParams({ ...EMPTY_TASK_FILTERS, blockedOnly: false }), {});
  assert.equal(hasTaskFilters({ ...EMPTY_TASK_FILTERS, blockedOnly: true }), true);
  // it's the Filter window's Dependencies group, so the Filter button counts it; off (null) doesn't count
  assert.equal(countSetFilters({ ...EMPTY_TASK_FILTERS, blockedOnly: true, type: "BUG" }, BOARD_GROUPS), 2);
  assert.equal(countSetFilters(EMPTY_TASK_FILTERS, BOARD_GROUPS), 0);
  assert.deepEqual(taskFilterParams({ ...EMPTY_TASK_FILTERS, blockedOnly: true, label: "api" }), { label: "api", blockedOnly: true });
});
