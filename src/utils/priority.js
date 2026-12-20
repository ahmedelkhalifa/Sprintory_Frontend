// Suggested priorities (PMP-197, backend ai-docs.md §12): pure helpers for the Assistant page's Priorities section and
// the Backlog. The backend scores the tasks and picks the suggestion and the order; these only word and arrange them.
import { canApplyAction } from "./proposal.js";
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

// Where a suggested action is done by hand (`skipApplyable`: the ones Apply handles have no link, PMP-200): the task for its priority, the
// Backlog for its place. [{ label, to }]; an action this version doesn't know gets no link
export const priorityActionLinks = (row, workspace, project, { skipApplyable = false } = {}) => {
  const paths = {
    SET_PRIORITY: taskPath(workspace, project, row.taskId),
    REPRIORITIZE_TASK: projectTabPath(workspace, project, "backlog"),
  };
  return row.suggestedActions
    .filter((action) => paths[action.type] && !(skipApplyable && canApplyAction(action)))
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
