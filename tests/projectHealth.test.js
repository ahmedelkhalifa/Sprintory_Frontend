import test from "node:test";
import assert from "node:assert/strict";
import {
  HEALTH_BATCH_MAX,
  daysLate,
  healthBatchIds,
  healthById,
  healthHeadline,
  healthLabel,
  healthReasonLines,
  healthSignalRows,
  sprintBehindText,
} from "../src/utils/projectHealth.js";
import { MILESTONES_SECTION_ID } from "../src/utils/milestone.js";

const workspace = { id: 3, slug: "acme" };
const scrum = { id: 12, template: "SCRUM" };
const kanban = { id: 15, template: "KANBAN" };
const base = "/workspaces/acme/projects/12";

// the contract's §3.1 example: a Project Manager's view of an active Scrum project
const managerView = (signals = {}, over = {}) => ({
  projectId: 12,
  lifecycleStatus: "ACTIVE",
  today: "2026-12-09",
  label: "AT_RISK",
  reasons: ["OVERDUE_MILESTONES", "OVERDUE_TASKS", "SCHEDULE_CONFLICTS", "OVERALLOCATED_PEOPLE"],
  signals: {
    overdueTasks: 3,
    scheduleConflicts: 2,
    overallocatedPeople: 2,
    overdueMilestones: [{ id: 5, name: "Beta release", targetDate: "2026-12-01" }],
    activeSprint: { id: 42, name: "Sprint 3", burndownStatus: "ON_TRACK" },
    ...signals,
  },
  ...over,
});

const healthy = (signals = {}) =>
  managerView(
    {
      overdueTasks: 0,
      scheduleConflicts: 0,
      overallocatedPeople: 0,
      overdueMilestones: [],
      activeSprint: null,
      ...signals,
    },
    { label: "HEALTHY", reasons: [] },
  );

const completed = { projectId: 12, lifecycleStatus: "COMPLETED", today: "2026-12-09", label: "COMPLETED", reasons: [], signals: null };

const twoMilestones = [
  { id: 5, name: "Beta", targetDate: "2026-12-01" },
  { id: 6, name: "GA", targetDate: "2026-12-05" },
];

const behindSprint = { id: 42, name: "Sprint 3", burndownStatus: "BEHIND" };

const row = (rows, id) => rows.find((r) => r.id === id);

test("healthLabel gives each label its text and color, and nothing for an unknown one", () => {
  assert.deepEqual(healthLabel("AT_RISK"), { text: "At risk", tone: "error.main" });
  assert.deepEqual(healthLabel("NEEDS_ATTENTION"), { text: "Needs attention", tone: "warning.main" });
  assert.deepEqual(healthLabel("HEALTHY"), { text: "Healthy", tone: "success.main" });
  assert.deepEqual(healthLabel("COMPLETED"), { text: "Completed", tone: "text.secondary" });
  assert.deepEqual(healthLabel("ARCHIVED"), { text: "Archived", tone: "text.secondary" });
  assert.equal(healthLabel("SOMETHING_NEW"), null);
  assert.equal(healthLabel(undefined), null);
});

test("healthReasonLines words every reason in the backend's order", () => {
  assert.deepEqual(healthReasonLines(managerView()), [
    "1 overdue milestone",
    "3 overdue tasks",
    "2 schedule conflicts",
    "2 people overallocated in the next 8 weeks",
  ]);
});

test("healthReasonLines uses singular and plural forms", () => {
  const health = managerView({ overdueTasks: 1, scheduleConflicts: 1, overallocatedPeople: 1, overdueMilestones: twoMilestones });
  assert.deepEqual(healthReasonLines(health), [
    "2 overdue milestones",
    "1 overdue task",
    "1 schedule conflict",
    "1 person overallocated in the next 8 weeks",
  ]);
});

test("healthReasonLines names a sprint that is behind", () => {
  const health = managerView(
    { overdueMilestones: [], overdueTasks: 0, scheduleConflicts: 0, overallocatedPeople: 0, activeSprint: behindSprint },
    { reasons: ["SPRINT_BEHIND"] },
  );
  assert.deepEqual(healthReasonLines(health), ["Sprint 3 is behind schedule"]);
});

test("healthReasonLines: Healthy says so, completed and archived say nothing", () => {
  assert.deepEqual(healthReasonLines(healthy()), ["No risks found."]);
  assert.deepEqual(healthReasonLines(completed), []);
  assert.deepEqual(healthReasonLines({ ...completed, label: "ARCHIVED", lifecycleStatus: "ARCHIVED" }), []);
  assert.deepEqual(healthReasonLines(null), []);
});

test("healthReasonLines never turns a hidden overallocation into a sentence", () => {
  // a Developer's view: null, and the backend leaves the reason out; a stray reason must not show either
  const health = managerView({ overallocatedPeople: null }, { reasons: ["OVERDUE_MILESTONES", "OVERALLOCATED_PEOPLE"] });
  assert.deepEqual(healthReasonLines(health), ["1 overdue milestone"]);
});

test("sprintBehindText only speaks up for a sprint that is behind", () => {
  assert.equal(sprintBehindText(managerView({ activeSprint: behindSprint })), "Sprint 3 is behind schedule");
  for (const status of ["ON_TRACK", "AHEAD", null]) {
    assert.equal(sprintBehindText(managerView({ activeSprint: { ...behindSprint, burndownStatus: status } })), "", String(status));
  }
  assert.equal(sprintBehindText(healthy()), "");
  assert.equal(sprintBehindText(completed), "");
});

test("daysLate counts whole days from the target date to the server's today", () => {
  assert.equal(daysLate("2026-12-07", "2026-12-09"), 2);
  assert.equal(daysLate("2026-12-08", "2026-12-09"), 1);
  assert.equal(daysLate("2026-11-30", "2026-12-01"), 1);
  assert.equal(daysLate("2026-12-09", "2026-12-09"), 0);
  assert.equal(daysLate(null, "2026-12-09"), 0);
  assert.equal(daysLate("2026-12-07", undefined), 0);
});

test("healthHeadline: one overdue milestone says how late it is", () => {
  assert.equal(healthHeadline(managerView()), "Beta release is 8 days late");
  const alpha = managerView({ overdueMilestones: [{ id: 7, name: "Alpha release", targetDate: "2026-12-07" }] });
  assert.equal(healthHeadline(alpha), "Alpha release is 2 days late");
  const yesterday = managerView({ overdueMilestones: [{ id: 7, name: "Alpha release", targetDate: "2026-12-08" }] });
  assert.equal(healthHeadline(yesterday), "Alpha release is 1 day late");
  // no usable date: still late
  const noDate = managerView({ overdueMilestones: [{ id: 7, name: "Alpha release", targetDate: null }] });
  assert.equal(healthHeadline(noDate), "Alpha release is late");
});

test("healthHeadline: the most serious reason first", () => {
  assert.equal(healthHeadline(managerView({ overdueMilestones: twoMilestones })), "2 milestones are late");
  const sprint = managerView({ overdueMilestones: [], activeSprint: behindSprint }, { reasons: ["SPRINT_BEHIND", "OVERDUE_TASKS"] });
  assert.equal(healthHeadline(sprint), "Sprint 3 is behind schedule");
  const tasks = managerView({ overdueMilestones: [] }, { label: "NEEDS_ATTENTION", reasons: ["OVERDUE_TASKS", "SCHEDULE_CONFLICTS"] });
  assert.equal(healthHeadline(tasks), "3 tasks are overdue");
  const oneTask = managerView({ overdueMilestones: [], overdueTasks: 1 }, { label: "NEEDS_ATTENTION", reasons: ["OVERDUE_TASKS"] });
  assert.equal(healthHeadline(oneTask), "1 task is overdue");
  const conflicts = managerView({ overdueMilestones: [], overdueTasks: 0 }, { label: "NEEDS_ATTENTION", reasons: ["SCHEDULE_CONFLICTS"] });
  assert.equal(healthHeadline(conflicts), "2 schedule conflicts");
  const people = managerView(
    { overdueMilestones: [], overdueTasks: 0, scheduleConflicts: 0 },
    { label: "NEEDS_ATTENTION", reasons: ["OVERALLOCATED_PEOPLE"] },
  );
  assert.equal(healthHeadline(people), "2 people overallocated in the next 8 weeks");
});

test("healthHeadline: healthy, completed, archived and nothing", () => {
  assert.equal(healthHeadline(healthy()), "No risks found");
  assert.equal(healthHeadline(completed), "This project is completed");
  assert.equal(healthHeadline({ ...completed, label: "ARCHIVED", lifecycleStatus: "ARCHIVED" }), "This project is archived");
  assert.equal(healthHeadline(null), "");
  // a hidden overallocation is skipped, never the headline
  const hidden = managerView({ overdueMilestones: [], overdueTasks: 0, overallocatedPeople: null }, { label: "NEEDS_ATTENTION", reasons: ["OVERALLOCATED_PEOPLE", "SCHEDULE_CONFLICTS"] });
  assert.equal(healthHeadline(hidden), "2 schedule conflicts");
});

test("healthSignalRows: most serious first, each with a short pill, its color and a link", () => {
  const rows = healthSignalRows(managerView(), workspace, scrum);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["overdueMilestones", "overdueTasks", "scheduleConflicts", "overallocatedPeople"],
  );
  assert.deepEqual(row(rows, "overdueMilestones"), {
    id: "overdueMilestones",
    title: "Overdue milestones",
    pill: "1 late",
    tone: "error.main",
    label: "1 overdue milestone",
    // one milestone: its own page
    to: `${base}/milestones/5`,
    scrollTo: null,
  });
  assert.deepEqual(row(rows, "overdueTasks"), {
    id: "overdueTasks",
    title: "Overdue tasks",
    pill: "3 tasks",
    tone: "warning.main",
    label: "3 overdue tasks",
    to: `${base}/backlog?overdueOnly=true`,
    scrollTo: null,
  });
  assert.equal(row(rows, "scheduleConflicts").pill, "2 conflicts");
  assert.equal(row(rows, "scheduleConflicts").tone, "warning.main");
  assert.equal(row(rows, "scheduleConflicts").to, `${base}/timeline?sprint=all`);
  assert.equal(row(rows, "overallocatedPeople").pill, "2 people");
  assert.equal(row(rows, "overallocatedPeople").label, "2 people overallocated in the next 8 weeks");
  assert.equal(row(rows, "overallocatedPeople").to, `${base}/workload`);
});

test("healthSignalRows: several overdue milestones scroll to the Milestones section", () => {
  const milestones = row(healthSignalRows(managerView({ overdueMilestones: twoMilestones }), workspace, scrum), "overdueMilestones");
  assert.equal(milestones.pill, "2 late");
  assert.equal(milestones.to, null);
  assert.equal(milestones.scrollTo, MILESTONES_SECTION_ID);
});

test("healthSignalRows: singular pills", () => {
  const rows = healthSignalRows(managerView({ overdueTasks: 1, scheduleConflicts: 1, overallocatedPeople: 1 }), workspace, scrum);
  assert.equal(row(rows, "overdueTasks").pill, "1 task");
  assert.equal(row(rows, "scheduleConflicts").pill, "1 conflict");
  assert.equal(row(rows, "overallocatedPeople").pill, "1 person");
});

test("healthSignalRows: a sprint that is behind gets its own row after the milestones, linking to its burndown", () => {
  const rows = healthSignalRows(managerView({ activeSprint: behindSprint }), workspace, scrum);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["overdueMilestones", "sprintBehind", "overdueTasks", "scheduleConflicts", "overallocatedPeople"],
  );
  assert.deepEqual(row(rows, "sprintBehind"), {
    id: "sprintBehind",
    title: "Sprint 3",
    pill: "Behind",
    tone: "error.main",
    label: "Sprint 3 is behind schedule",
    to: `${base}/reports/burndown?sprint=42&unit=points&days=working`,
    scrollTo: null,
  });
  // on track, ahead, no status or no sprint: no row (the sprint card isn't repeated)
  for (const status of ["ON_TRACK", "AHEAD", null]) {
    const ids = healthSignalRows(managerView({ activeSprint: { ...behindSprint, burndownStatus: status } }), workspace, scrum).map((r) => r.id);
    assert.ok(!ids.includes("sprintBehind"), String(status));
  }
  assert.ok(!healthSignalRows(healthy(), workspace, scrum).some((r) => r.id === "sprintBehind"));
});

test("healthSignalRows: a signal at zero is none, with no link", () => {
  const rows = healthSignalRows(healthy(), workspace, scrum);
  assert.equal(rows.length, 4);
  for (const r of rows) {
    assert.equal(r.pill, null, r.id);
    assert.equal(r.to, null, r.id);
    assert.equal(r.scrollTo, null, r.id);
  }
});

test("healthSignalRows: a hidden overallocation has no row at all (never 'None')", () => {
  const rows = healthSignalRows(healthy({ overallocatedPeople: null }), workspace, scrum);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["overdueMilestones", "overdueTasks", "scheduleConflicts"],
  );
});

test("healthSignalRows: Kanban's overdue tasks open the board", () => {
  const rows = healthSignalRows(managerView({}, { projectId: 15 }), workspace, kanban);
  assert.equal(row(rows, "overdueTasks").to, "/workspaces/acme/projects/15/board?overdueOnly=true");
});

test("healthSignalRows: a completed or archived project has no rows", () => {
  assert.deepEqual(healthSignalRows(completed, workspace, scrum), []);
  assert.deepEqual(healthSignalRows(null, workspace, scrum), []);
});

test("healthBatchIds keeps each id once, only real ids, at most 100", () => {
  assert.deepEqual(healthBatchIds([12, 15, 12, "18"]), [12, 15, 18]);
  assert.deepEqual(healthBatchIds([0, -1, 1.5, "abc", null, 7]), [7]);
  assert.deepEqual(healthBatchIds([]), []);
  assert.deepEqual(healthBatchIds(), []);
  const many = Array.from({ length: 150 }, (_, i) => i + 1);
  assert.equal(healthBatchIds(many).length, HEALTH_BATCH_MAX);
});

test("healthById maps the answer by project id; a project left out has no entry", () => {
  const map = healthById([managerView(), { ...completed, projectId: 18 }]);
  assert.deepEqual(Object.keys(map), ["12", "18"]);
  assert.equal(map[12].label, "AT_RISK");
  assert.equal(map[18].label, "COMPLETED");
  assert.equal(map[15], undefined);
  assert.deepEqual(healthById(null), {});
});
