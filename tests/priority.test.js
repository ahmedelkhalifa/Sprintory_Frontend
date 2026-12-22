import test from "node:test";
import assert from "node:assert/strict";
import {
  PRIORITY_FILTERS,
  inSuggestedOrder,
  priorityActionLinks,
  priorityInsight,
  suggestionFor,
  suggestionsByTask,
  withDismissals,
} from "../src/utils/priority.js";

const workspace = { id: 7, slug: "acme" };
const project = { id: 12 };

const row = (fields = {}) => ({
  position: 1,
  taskId: 42,
  key: "MOB-42",
  title: "Login fails on Safari",
  score: 64,
  currentPriority: "MEDIUM",
  suggestedPriority: "HIGHEST",
  mismatch: true,
  blocked: false,
  hint: null,
  explanation: { factors: [], sources: [], ruleVersion: "priority-v2" },
  suggestedActions: [],
  insightKey: "PRIORITY:TASK:42:abc",
  dismissed: false,
  ...fields,
});
const pageOf = (...content) => ({ content, page: 0, size: 20, totalElements: content.length, totalPages: 1 });
const ids = (tasks) => tasks.map((task) => task.id);

test("a suggestion is titled like its insight, a task without one by its own name", () => {
  assert.equal(priorityInsight(row()).title, "Raise MOB-42 to Highest");
  assert.equal(priorityInsight(row({ hint: "Finish MOB-29 first." })).title, "Raise MOB-42 to Highest. Finish MOB-29 first.");
  const plain = priorityInsight(row({ mismatch: false, suggestedPriority: "MEDIUM", insightKey: null }));
  assert.equal(plain.title, "MOB-42 Login fails on Safari");
  assert.equal(plain.key, null);
});

test("the Why? panel gets the score, explanation and actions as sent", () => {
  const sent = row({ suggestedActions: [{ label: "Set priority to Highest", type: "SET_PRIORITY" }] });
  const insight = priorityInsight(sent);
  assert.equal(insight.type, "PRIORITY");
  assert.equal(insight.score, 64);
  assert.equal(insight.explanation, sent.explanation);
  assert.equal(insight.suggestedActions, sent.suggestedActions);
});

test("the actions link to the task and the Backlog, an unknown one to nothing", () => {
  const links = priorityActionLinks(
    row({
      suggestedActions: [
        { label: "Set priority to Highest", type: "SET_PRIORITY" },
        { label: "Move to top of backlog", type: "REPRIORITIZE_TASK" },
        { label: "Something new", type: "TELEPORT_TASK" },
      ],
    }),
    workspace,
    project,
  );
  assert.deepEqual(links, [
    { label: "Set priority to Highest", to: "/workspaces/acme/projects/12/tasks/42" },
    { label: "Move to top of backlog", to: "/workspaces/acme/projects/12/backlog" },
  ]);
});

test("a dismissed row leaves the suggestions but stays in the list of all tasks", () => {
  const page = pageOf(row(), row({ taskId: 43, insightKey: "k43" }), row({ taskId: 44, insightKey: null }));
  const changes = { k43: true };

  const suggestions = withDismissals(page, changes, PRIORITY_FILTERS.MISMATCHES);
  assert.deepEqual(suggestions.content.map((r) => r.taskId), [42, 44]);
  assert.equal(suggestions.totalElements, 2);

  const all = withDismissals(page, changes, PRIORITY_FILTERS.ALL);
  assert.deepEqual(all.content.map((r) => r.dismissed), [false, true, false]);
  assert.equal(all.totalElements, 3);

  assert.equal(withDismissals(all, { k43: false }, PRIORITY_FILTERS.ALL).content[1].dismissed, false);
  assert.equal(withDismissals(null, changes, PRIORITY_FILTERS.ALL), null);
});

test("a hint belongs to its task, until the task's priority changes", () => {
  const suggestions = suggestionsByTask([row()]);
  assert.equal(suggestionFor(suggestions, { id: 42, priority: "MEDIUM" }).suggestedPriority, "HIGHEST");
  assert.equal(suggestionFor(suggestions, { id: 42, priority: "HIGHEST" }), undefined);
  assert.equal(suggestionFor(suggestions, { id: 99, priority: "MEDIUM" }), undefined);
  assert.equal(suggestionsByTask(null).size, 0);
});

test("the suggested order sorts a copy, with unscored tasks last in their own order", () => {
  const backlog = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  const rows = [row({ taskId: 4, position: 1 }), row({ taskId: 9, position: 2, sprintId: 5 }), row({ taskId: 2, position: 3 })];
  assert.deepEqual(ids(inSuggestedOrder(backlog, rows)), [4, 2, 1, 3]);
  assert.deepEqual(ids(backlog), [1, 2, 3, 4]);
  assert.deepEqual(ids(inSuggestedOrder(backlog, [])), [1, 2, 3, 4]);
});

test("Rin's order takes each task's explanation and dismissal from the score list, and says why it fell back", async () => {
  const { aiOrderRows, aiOrderFallbackText, scoreRankText } = await import("../src/utils/priority.js");
  const order = {
    source: "AI",
    fallback: null,
    rows: [
      { position: 1, scorePosition: 2, taskId: 29, key: "MOB-29", currentPriority: "MEDIUM", suggestedPriority: "HIGHEST", reason: "Both need it." },
      { position: 2, scorePosition: 1, taskId: 42, key: "MOB-42", currentPriority: "HIGH", suggestedPriority: null, reason: "Overdue." },
      { position: 3, scorePosition: 3, taskId: 77, key: "MOB-77", currentPriority: "LOW", suggestedPriority: "LOW", reason: null },
    ],
  };
  const scoreRows = [
    { taskId: 42, mismatch: false, explanation: { factors: [] }, suggestedActions: [], insightKey: null, dismissed: false },
    { taskId: 29, mismatch: true, explanation: { factors: [1] }, suggestedActions: [{ type: "SET_PRIORITY" }], insightKey: "K29", dismissed: true },
  ];
  const rows = aiOrderRows(order, scoreRows);
  assert.deepEqual(rows.map((r) => r.taskId), [29, 42, 77]);
  assert.equal(rows[0].insightKey, "K29");
  assert.equal(rows[0].dismissed, true);
  assert.equal(rows[1].suggestedPriority, "HIGH");
  assert.equal(rows[1].mismatch, false);
  // beyond the loaded score list: no Why?, no actions
  assert.equal(rows[2].explanation, null);
  assert.deepEqual(rows[2].suggestedActions, []);
  assert.deepEqual(aiOrderRows(order, scoreRows, { byScore: true }).map((r) => r.taskId), [42, 29, 77]);

  assert.equal(scoreRankText(rows[0]), "Score rank 2");
  assert.equal(scoreRankText(rows[2]), "");
  assert.equal(aiOrderFallbackText(order), "");
  assert.equal(aiOrderFallbackText({ source: "SCORE", fallback: "BUDGET" }), "This month's Rin budget is used up.");
  assert.equal(aiOrderFallbackText({ source: "SCORE", fallback: null }), "");
});
