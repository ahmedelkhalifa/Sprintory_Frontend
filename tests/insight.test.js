import test from "node:test";
import assert from "node:assert/strict";
import {
  ASSISTANT_SECTIONS,
  assistantPath,
  canSeeAssistant,
  closedProjectText,
  factorContribution,
  factorShare,
  factorValue,
  factorWeight,
  insightScore,
  insightActionLinks,
  insightActionPath,
  insightSeverity,
  insightSpokenName,
  insightSubjectLabel,
  ROW_LINKS_MAX,
  rowActionLinks,
  insightTypeLabel,
  moreInsightsText,
  RISK_TABS,
  riskLevelOf,
  riskText,
  sectionInsights,
  sourceLink,
  sourceTypeLabel,
  sprintRiskInsight,
  taskRiskInsight,
  topInsights,
} from "../src/utils/insight.js";

const list = (...types) => ({ today: "2026-12-17", insights: types.map((type, i) => ({ key: `k${i}`, type })) });
const keys = (insights) => insights.map((insight) => insight.key);

test("the card shows the first three in the server's order and says how many are left", () => {
  const data = list("BOTTLENECK", "PRIORITY", "DELAY_RISK", "PRIORITY", "PRIORITY");
  assert.deepEqual(keys(topInsights(data)), ["k0", "k1", "k2"]);
  assert.equal(moreInsightsText(data), "2 more on Rin's page");
  assert.equal(moreInsightsText(list("PRIORITY", "PRIORITY", "PRIORITY")), "");
  assert.deepEqual(topInsights(null), []);
  assert.equal(moreInsightsText(null), "");
});

test("the page's sections split the insights by type and keep their order", () => {
  const data = list("BOTTLENECK", "PRIORITY", "DELAY_RISK", "PRIORITY");
  const [priorities, risks] = ASSISTANT_SECTIONS;
  assert.deepEqual(keys(sectionInsights(data, priorities)), ["k1", "k3"]);
  assert.deepEqual(keys(sectionInsights(data, risks)), ["k0", "k2"]);
  assert.deepEqual(sectionInsights(null, risks), []);
});

test("severities and types have words, also ones we don't know yet", () => {
  assert.deepEqual(insightSeverity("CRITICAL"), { text: "Critical", tone: "error.main" });
  assert.equal(insightTypeLabel("DELAY_RISK"), "Delay risk");
  assert.deepEqual(insightSeverity("VERY_HIGH"), { text: "Very high", tone: "text.secondary" });
  assert.equal(insightTypeLabel("SCOPE_CREEP"), "Scope creep");
  assert.equal(sourceTypeLabel("MILESTONE"), "Milestone");
});

test("factors show the numbers as sent, with a sign on the contribution", () => {
  assert.equal(factorValue(true), "Yes");
  assert.equal(factorValue(false), "No");
  assert.equal(factorValue(0), "0");
  assert.equal(factorValue("Highest"), "Highest");
  assert.equal(factorValue(null), "—");
  assert.equal(factorWeight(0.6), "0.6");
  assert.equal(factorWeight(25), "25");
  assert.equal(insightScore(80), "Score 80");
  assert.equal(insightScore(72.456), "Score 72.46");
  assert.equal(factorContribution(60), "+60");
  assert.equal(factorContribution(-10.126), "-10.13");
  assert.equal(factorContribution(0), "0");
  assert.equal(factorContribution(-0.001), "0");
});

test("only a path inside the app becomes a link", () => {
  const link = "/workspaces/acme/projects/12/tasks/42";
  assert.equal(sourceLink({ link }), link);
  for (const bad of ["https://evil.example", "//evil.example", "javascript:alert(1)", "/workspaces/a//b", "/workspaces/\\evil", "/api/v1/x", "", undefined]) {
    assert.equal(sourceLink({ link: bad }), null, String(bad));
  }
});

test("the Assistant is for project members who see the work, Viewers too", () => {
  assert.equal(canSeeAssistant({ roles: ["VIEWER"], permissions: ["VIEW_WORK"] }), true);
  assert.equal(canSeeAssistant({ roles: ["MEMBER"], permissions: [] }), false);
  // a workspace admin outside the project
  assert.equal(canSeeAssistant({ roles: [], permissions: ["MANAGE_MEMBERS"] }), false);
  assert.equal(canSeeAssistant({ roles: [], permissions: ["VIEW_WORK"] }), false);
});

test("a closed project says so instead of 'no issues'", () => {
  assert.equal(closedProjectText({ status: "ACTIVE" }), "");
  assert.match(closedProjectText({ status: "COMPLETED" }), /active projects/);
  assert.match(closedProjectText({ status: "ARCHIVED" }), /active projects/);
});

test("assistantPath", () => {
  assert.equal(assistantPath({ id: 3, slug: "acme" }, { id: 12 }), "/workspaces/acme/projects/12/assistant");
});

const workspace = { slug: "acme" };
const project = { id: 12 };

test("the Risks tabs split delays from bottlenecks in the server's order", () => {
  const data = list("BOTTLENECK", "PRIORITY", "DELAY_RISK", "BOTTLENECK");
  const [delays, bottlenecks] = RISK_TABS;
  assert.deepEqual(keys(sectionInsights(data, delays)), ["k2"]);
  assert.deepEqual(keys(sectionInsights(data, bottlenecks)), ["k0", "k3"]);
  // together they are the section
  assert.deepEqual(RISK_TABS.flatMap((tab) => tab.types), ASSISTANT_SECTIONS[1].types);
});

test("a risk marker shows only the levels the backend knows", () => {
  assert.equal(riskLevelOf({ riskLevel: "CRITICAL" }), "CRITICAL");
  assert.equal(riskLevelOf({ riskLevel: "WARNING" }), "WARNING");
  assert.equal(riskLevelOf({ riskLevel: null }), null);
  assert.equal(riskLevelOf({}), null);
  assert.equal(riskLevelOf({ riskLevel: "INFO" }), null);
  assert.equal(riskLevelOf(null), null);
  assert.equal(riskText("CRITICAL"), "Critical delay risk");
  assert.equal(riskText("WARNING"), "Delay risk");
  assert.equal(riskText(null), "");
});

test("a marker and a banner find their own delay risk, never another type or subject", () => {
  const data = {
    insights: [
      { key: "a", type: "PRIORITY", subject: { type: "TASK", id: 42 } },
      { key: "b", type: "DELAY_RISK", subject: { type: "SPRINT", id: 42 } },
      { key: "c", type: "DELAY_RISK", subject: { type: "TASK", id: 42 } },
      { key: "d", type: "DELAY_RISK", subject: { type: "TASK", id: 42 } },
    ],
  };
  assert.equal(taskRiskInsight(data, 42).key, "c");
  assert.equal(sprintRiskInsight(data, 42).key, "b");
  assert.equal(taskRiskInsight(data, 7), null);
  assert.equal(taskRiskInsight(null, 42), null);
  assert.equal(sprintRiskInsight({ insights: [] }, 1), null);
});

test("every action opens the page where the change is made by hand", () => {
  const path = (type, parameters) => insightActionPath({ type, parameters }, workspace, project);
  const task = "/workspaces/acme/projects/12/tasks/42";
  for (const type of ["REASSIGN_TASK", "RESCHEDULE_TASK", "RAISE_TASK_PRIORITY", "SET_PRIORITY", "SPLIT_TASK", "REVIEW_ASSIGNMENT"]) {
    assert.equal(path(type, { taskId: 42 }), task);
  }
  // ranking the backlog happens in the Backlog, not on the task
  assert.equal(path("REPRIORITIZE_TASK", { taskId: 42 }), "/workspaces/acme/projects/12/backlog");
  assert.equal(path("MOVE_OUT_OF_SPRINT", { taskId: 42 }), "/workspaces/acme/projects/12/backlog");
  assert.equal(path("REVIEW_SPRINT_SCOPE", { sprintId: 3 }), "/workspaces/acme/projects/12/backlog");
  assert.equal(path("RESCHEDULE_MILESTONE", { milestoneId: 5 }), "/workspaces/acme/projects/12/milestones/5");
  assert.equal(path("ADJUST_ALLOCATION", { userId: 9 }), "/workspaces/acme/projects/12/allocations?user=9");
});

test("an action without a usable id or a known type has no link", () => {
  const path = (type, parameters) => insightActionPath({ type, parameters }, workspace, project);
  assert.equal(path("RESCHEDULE_TASK", {}), null);
  assert.equal(path("RESCHEDULE_TASK", { taskId: "42" }), null);
  assert.equal(path("RESCHEDULE_TASK", { taskId: -1 }), null);
  assert.equal(path("ADJUST_ALLOCATION", { userId: 0 }), null);
  assert.equal(path("DELETE_EVERYTHING", { taskId: 42 }), null);
  assert.equal(insightActionPath(null, workspace, project), null);
});

test("the links of an insight keep the backend's labels and order and skip what has no page", () => {
  const insight = {
    suggestedActions: [
      { label: "Reassign to Amir (40%)", type: "REASSIGN_TASK", parameters: { taskId: 42, assigneeId: 8 } },
      { label: "Unknown thing", type: "SOMETHING_NEW", parameters: {} },
      { label: "Change the due date", type: "RESCHEDULE_TASK", parameters: { taskId: 42 } },
    ],
  };
  assert.deepEqual(insightActionLinks(insight, workspace, project), [
    { label: "Reassign to Amir (40%)", to: "/workspaces/acme/projects/12/tasks/42" },
    { label: "Change the due date", to: "/workspaces/acme/projects/12/tasks/42" },
  ]);
  assert.deepEqual(insightActionLinks({}, workspace, project), []);
  assert.deepEqual(insightActionLinks(null, workspace, project), []);
});

test("a row shows the first three action links, in order, and the Why? window keeps all of them", () => {
  const insight = {
    suggestedActions: Array.from({ length: 20 }, (_, i) => ({
      label: "Review assignment",
      type: "REVIEW_ASSIGNMENT",
      parameters: { taskId: i + 1 },
    })),
  };
  assert.equal(ROW_LINKS_MAX, 3);
  assert.deepEqual(
    rowActionLinks(insight, workspace, project).map((link) => link.to),
    [1, 2, 3].map((id) => `/workspaces/acme/projects/12/tasks/${id}`),
  );
  assert.equal(insightActionLinks(insight, workspace, project).length, 20);
  assert.deepEqual(rowActionLinks({ suggestedActions: [] }, workspace, project), []);
});

test("a risk's general title gets its subject's name, a priority never does", () => {
  const risk = { type: "DELAY_RISK", title: "Task at risk of delay", subject: { type: "TASK", id: 42, label: "MOB-42 Login page" } };
  assert.equal(insightSubjectLabel(risk), "MOB-42 Login page");
  assert.equal(insightSpokenName(risk), "Task at risk of delay: MOB-42 Login page");
  // priority titles carry the task key already
  const priority = { type: "PRIORITY", title: "Start MOB-42 first", subject: { type: "TASK", id: 42, label: "MOB-42 Login page" } };
  assert.equal(insightSubjectLabel(priority), null);
  assert.equal(insightSpokenName(priority), "Start MOB-42 first");
});

test("a subject name is not repeated when the title holds it, and an empty one adds nothing", () => {
  const named = { type: "BOTTLENECK", title: "Overloaded: Amir Khan", subject: { type: "PERSON", id: 8, label: "amir khan" } };
  assert.equal(insightSubjectLabel(named), null);
  for (const label of ["", "   ", null, undefined, 7]) {
    assert.equal(insightSubjectLabel({ type: "BOTTLENECK", title: "Stuck", subject: { label } }), null);
  }
  assert.equal(insightSubjectLabel({ type: "BOTTLENECK", title: "Stuck" }), null);
  assert.equal(insightSubjectLabel(null), null);
  assert.equal(insightSpokenName({ type: "BOTTLENECK", title: "Stuck" }), "Stuck");
});

test("factorShare draws a contribution against the largest one, either sign", () => {
  const factors = [{ contribution: 40 }, { contribution: -10 }, { contribution: 20 }, { contribution: "n/a" }];
  assert.equal(factorShare(40, factors), 1);
  assert.equal(factorShare(20, factors), 0.5);
  assert.equal(factorShare(-10, factors), 0.25);
  assert.equal(factorShare(0, factors), 0);
  assert.equal(factorShare("n/a", factors), 0);
  assert.equal(factorShare(0, [{ contribution: 0 }]), 0);
  assert.equal(factorShare(5, []), 0);
});
