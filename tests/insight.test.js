import test from "node:test";
import assert from "node:assert/strict";
import {
  ASSISTANT_SECTIONS,
  assistantPath,
  canSeeAssistant,
  closedProjectText,
  factorContribution,
  factorValue,
  factorWeight,
  insightScore,
  insightSeverity,
  insightTypeLabel,
  moreInsightsText,
  sectionInsights,
  sourceLink,
  sourceTypeLabel,
  topInsights,
} from "../src/utils/insight.js";

const list = (...types) => ({ today: "2026-12-17", insights: types.map((type, i) => ({ key: `k${i}`, type })) });
const keys = (insights) => insights.map((insight) => insight.key);

test("the card shows the first three in the server's order and says how many are left", () => {
  const data = list("BOTTLENECK", "PRIORITY", "DELAY_RISK", "PRIORITY", "PRIORITY");
  assert.deepEqual(keys(topInsights(data)), ["k0", "k1", "k2"]);
  assert.equal(moreInsightsText(data), "2 more on the Assistant page");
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
