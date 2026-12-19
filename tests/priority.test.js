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
  explanation: { factors: [], sources: [], ruleVersion: "priority-v1" },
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
