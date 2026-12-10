import test from "node:test";
import assert from "node:assert/strict";
import {
  HEALTH_BATCH_MAX,
  healthBatchIds,
  healthById,
  healthLabel,
  healthReasonLines,
  healthSignalRows,
  sprintBehindLine,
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
  const health = managerView(
    {
      overdueTasks: 1,
      scheduleConflicts: 1,
      overallocatedPeople: 1,
      overdueMilestones: [
        { id: 5, name: "Beta", targetDate: "2026-12-01" },
        { id: 6, name: "GA", targetDate: "2026-12-05" },
      ],
    },
  );
  assert.deepEqual(healthReasonLines(health), [
    "2 overdue milestones",
    "1 overdue task",
    "1 schedule conflict",
    "1 person overallocated in the next 8 weeks",
  ]);
});

test("healthReasonLines names a sprint that is behind", () => {
  const health = managerView(
    { overdueMilestones: [], overdueTasks: 0, scheduleConflicts: 0, overallocatedPeople: 0, activeSprint: { id: 42, name: "Sprint 3", burndownStatus: "BEHIND" } },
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

test("healthSignalRows: counts with links, in the contract's order", () => {
  const rows = healthSignalRows(managerView(), workspace, scrum);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["overdueTasks", "scheduleConflicts", "overallocatedPeople", "overdueMilestones"],
  );
  assert.deepEqual(row(rows, "overdueTasks"), {
    id: "overdueTasks",
    title: "Overdue tasks",
    text: "3 overdue tasks",
    to: `${base}/backlog?overdueOnly=true`,
    scrollTo: null,
  });
  assert.equal(row(rows, "scheduleConflicts").text, "2 conflicts");
  assert.equal(row(rows, "scheduleConflicts").to, `${base}/timeline`);
  assert.equal(row(rows, "overallocatedPeople").text, "2 people in the next 8 weeks");
  assert.equal(row(rows, "overallocatedPeople").to, `${base}/workload`);
  assert.equal(row(rows, "overdueMilestones").text, "1 overdue milestone");
  // one milestone: its own page
  assert.equal(row(rows, "overdueMilestones").to, `${base}/milestones/5`);
  assert.equal(row(rows, "overdueMilestones").scrollTo, null);
});

test("healthSignalRows: several overdue milestones scroll to the Milestones section", () => {
  const rows = healthSignalRows(
    managerView({
      overdueMilestones: [
        { id: 5, name: "Beta", targetDate: "2026-12-01" },
        { id: 6, name: "GA", targetDate: "2026-12-05" },
      ],
    }),
    workspace,
    scrum,
  );
  const milestones = row(rows, "overdueMilestones");
  assert.equal(milestones.text, "2 overdue milestones");
  assert.equal(milestones.to, null);
  assert.equal(milestones.scrollTo, MILESTONES_SECTION_ID);
});

test("healthSignalRows: singular texts", () => {
  const rows = healthSignalRows(managerView({ overdueTasks: 1, scheduleConflicts: 1, overallocatedPeople: 1 }), workspace, scrum);
  assert.equal(row(rows, "overdueTasks").text, "1 overdue task");
  assert.equal(row(rows, "scheduleConflicts").text, "1 conflict");
  assert.equal(row(rows, "overallocatedPeople").text, "1 person in the next 8 weeks");
});

test("healthSignalRows: a signal at zero is none, with no link", () => {
  const rows = healthSignalRows(healthy(), workspace, scrum);
  assert.equal(rows.length, 4);
  for (const r of rows) {
    assert.equal(r.text, null, r.id);
    assert.equal(r.to, null, r.id);
    assert.equal(r.scrollTo, null, r.id);
  }
});

test("healthSignalRows: a hidden overallocation has no row at all (never 'None')", () => {
  const rows = healthSignalRows(healthy({ overallocatedPeople: null }), workspace, scrum);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["overdueTasks", "scheduleConflicts", "overdueMilestones"],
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

test("sprintBehindText and sprintBehindLine only speak up for a sprint that is behind", () => {
  const behind = managerView({ activeSprint: { id: 42, name: "Sprint 3", burndownStatus: "BEHIND" } });
  assert.equal(sprintBehindText(behind), "Sprint 3 is behind schedule");
  assert.deepEqual(sprintBehindLine(behind, workspace, scrum), {
    text: "Sprint 3 is behind schedule",
    to: `${base}/reports/burndown?sprint=42`,
  });

  for (const status of ["ON_TRACK", "AHEAD", null]) {
    const health = managerView({ activeSprint: { id: 42, name: "Sprint 3", burndownStatus: status } });
    assert.equal(sprintBehindText(health), "", String(status));
    assert.equal(sprintBehindLine(health, workspace, scrum), null, String(status));
  }
  assert.equal(sprintBehindLine(healthy(), workspace, scrum), null);
  assert.equal(sprintBehindLine(completed, workspace, scrum), null);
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
