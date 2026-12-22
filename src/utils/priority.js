// Suggested priorities (PMP-197, backend ai-docs.md §12): pure helpers for the Assistant page's Priorities section and
// the Backlog. The backend scores the tasks and picks the suggestion and the order; these only word and arrange them.
import { RIN_NAME } from "./assistantChat.js";
import { projectTabPath } from "./project.js";
import { taskPath } from "./task.js";

// what `GET …/ai/priorities` can answer: only the tasks to raise (without the dismissed ones), or every scored task
export const PRIORITY_FILTERS = { MISMATCHES: "mismatches", ALL: "all" };

const levelName = (priority) => priority.charAt(0) + priority.slice(1).toLowerCase();

// one row as the Why? panel wants it, titled like the same insight on the Overview. The row has no severity
export const priorityInsight = (row) => ({
  key: row.insightKey,
  type: "PRIORITY",
  score: row.score,
  title: row.mismatch
    ? [`Raise ${row.key} to ${levelName(row.suggestedPriority)}`, row.hint].filter(Boolean).join(". ")
    : `${row.key} ${row.title}`,
  explanation: row.explanation,
  suggestedActions: row.suggestedActions,
});

// Where a suggested action is done by hand (the Apply button, PMP-200, comes beside it): the task for its priority, the
// Backlog for its place. [{ label, to }]; an action this version doesn't know gets no link
export const priorityActionLinks = (row, workspace, project) => {
  const paths = {
    SET_PRIORITY: taskPath(workspace, project, row.taskId),
    REPRIORITIZE_TASK: projectTabPath(workspace, project, "backlog"),
  };
  return row.suggestedActions
    .filter((action) => paths[action.type])
    .map((action) => ({ label: action.label, to: paths[action.type] }));
};

// A loaded page with the dismissals changed since ({ [insightKey]: dismissed }), so a row doesn't wait for the next
// load: a dismissed one leaves the suggestions, and stays marked in the list of all tasks
export const withDismissals = (page, changes, filter) => {
  if (!page) return page;
  const changed = page.content.map((row) =>
    Object.hasOwn(changes, row.insightKey) ? { ...row, dismissed: changes[row.insightKey] } : row,
  );
  const content = filter === PRIORITY_FILTERS.MISMATCHES ? changed.filter((row) => !row.dismissed) : changed;
  return { ...page, content, totalElements: page.totalElements - (page.content.length - content.length) };
};

// the Backlog's hints: the suggestion of each task, by its id
export const suggestionsByTask = (rows) => new Map((rows ?? []).map((row) => [row.taskId, row]));

// a task's suggestion, unless its priority has changed since the suggestions were loaded
export const suggestionFor = (suggestions, task) => {
  const row = suggestions.get(task.id);
  return row?.currentPriority === task.priority ? row : undefined;
};

// The backlog's tasks in the suggested order. Tasks without a place in it (done ones, or one added a moment ago) come
// last, in the order they had. A new list for the screen only: nothing is saved
export const inSuggestedOrder = (tasks, rows) => {
  const positions = new Map(rows.map((row) => [row.taskId, row.position]));
  const place = (task) => positions.get(task.id) ?? Number.MAX_SAFE_INTEGER;
  return [...tasks].sort((a, b) => place(a) - place(b));
};

// ---- Rin's order (ai-docs.md §12.12) ----

// it orders at most this many tasks, the top of the score order; the rest keep the score order
export const AI_ORDER_LIMIT = 30;

// how the "Show all tasks" view is ordered while Rin's order is there
export const PRIORITY_ORDERS = { RIN: "rin", SCORE: "score" };

// why `GET …/ai-order` answered the score order instead (`fallback`); null (no open tasks, a closed project) says nothing
export const AI_ORDER_FALLBACK_TEXT = {
  AI_OFF: `${RIN_NAME} is turned off for this workspace.`,
  UNAVAILABLE: `${RIN_NAME} isn't available right now.`,
  BUDGET: `This month's ${RIN_NAME} budget is used up.`,
  FAILED: `${RIN_NAME} couldn't order the tasks, so this is the score order.`,
};

export const aiOrderFallbackText = (order) => (order?.source === "SCORE" && AI_ORDER_FALLBACK_TEXT[order.fallback]) || "";

// "Score rank 5" when Rin moved the task away from its place in the score order; "" when it kept it
export const scoreRankText = (row) =>
  Number.isFinite(row?.position) && Number.isFinite(row?.scorePosition) && row.position !== row.scorePosition
    ? `Score rank ${row.scorePosition}`
    : "";

// The ai-order rows as the Priorities rows show them. An ai-order row has no explanation, actions or dismissal, so it
// takes them from the same task in the loaded score list (`scoreRows`); one beyond that list has no Why? or actions.
// `byScore` lists them in their score order instead (the same tasks, `scorePosition`), as for "My tasks" by score
export const aiOrderRows = (order, scoreRows, { byScore = false } = {}) => {
  const scored = new Map((scoreRows ?? []).map((row) => [row.taskId, row]));
  const rows = (order?.rows ?? []).map((row) => {
    const score = scored.get(row.taskId);
    return {
      ...row,
      suggestedPriority: row.suggestedPriority ?? row.currentPriority,
      mismatch: score?.mismatch ?? Boolean(row.suggestedPriority && row.suggestedPriority !== row.currentPriority),
      explanation: score?.explanation ?? null,
      suggestedActions: score?.suggestedActions ?? [],
      insightKey: score?.insightKey ?? null,
      dismissed: score?.dismissed ?? false,
    };
  });
  return byScore ? rows.sort((a, b) => a.scorePosition - b.scorePosition) : rows;
};
