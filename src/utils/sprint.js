import { projectTabPath } from "./project.js";
import { formatEstimate, sumEstimates } from "./task.js";

// Pure helpers for sprints (backend sprints-docs.md; summary in docs/archive/dev-docs/sprints.md).

// the answer the Scrum Master gives when completing a sprint (sprints-docs §2, `goalAchieved`)
export const GOAL_ACHIEVED = [
  { value: "YES", label: "Yes", tone: "success.main" },
  { value: "PARTIALLY", label: "Partially", tone: "warning.main" },
  { value: "NO", label: "No", tone: "error.main" },
];

export const goalAchievedLabel = (value) => GOAL_ACHIEVED.find((answer) => answer.value === value)?.label ?? "";

// the answer's color; gray when there's none (a cancel, an imported sprint)
export const goalAchievedTone = (value) => GOAL_ACHIEVED.find((answer) => answer.value === value)?.tone ?? "text.secondary";

// closed (COMPLETED) or cancelled: read-only from then on, and no longer in GET /projects/{id}/sprints
export const isSprintEnded = (sprint) => sprint?.status === "COMPLETED" || sprint?.status === "CANCELLED";

// a task kept by an ended sprint (its done work), read-only since 22 Dec 2026: edits, moves, deletes and new subtasks
// answer 409. A subtask goes by its parent's sprint. `sprints` is GET /projects/{id}/sprints (planned and active only),
// which the task page already loads, so a sprint id missing from it has ended; Kanban (no sprints) never locks
export const inEndedSprint = (task, sprints, parent = null) => {
  const sprintId = (parent ?? task)?.sprintId;
  if (sprintId == null || !Array.isArray(sprints)) return false;
  return !sprints.some((sprint) => sprint.id === sprintId);
};

// a sprint's own page, under the Sprints tab (it shows what an ended sprint saved)
export const sprintPath = (workspace, project, sprintId) => `${projectTabPath(workspace, project, "sprints")}/${sprintId}`;

/**
 * The body of POST /sprints/{id}/complete (PMP-41) from the Complete sprint window. `destination` is where the unfinished
 * work goes: "backlog" (the top of it), "planned" (the sprint `plannedSprintId`) or "new" (a sprint created on the
 * spot); the backend refuses both at once, so at most one is sent. `endsEarly` comes from the close preview: the
 * window has shown the early-close warning, so the request confirms it.
 */
export const completeSprintRequest = (
  { goalAchieved, goalNote = "", destination = "backlog", plannedSprintId = null },
  { endsEarly = false } = {},
) => {
  const carryOverSprintId = destination === "planned" ? plannedSprintId : null;
  return {
    goalAchieved,
    goalNote: goalNote.trim() || null,
    carryOverSprintId,
    createSprint: destination === "new" && carryOverSprintId === null,
    confirmEarlyClose: endsEarly,
  };
};

const items = (count) => `${count} ${count === 1 ? "item" : "items"}`;

// the message after completing or cancelling ({ carriedOver, toSprint } is the backend's answer; `ending` "completed"
// or "cancelled"): "Sprint completed. 2 items moved to the top of the backlog", "… moved to MOB Sprint 5",
// "Sprint completed"
export const sprintEndedText = ({ carriedOver = 0, toSprint = null } = {}, ending = "completed") => {
  if (!carriedOver) return `Sprint ${ending}`;
  return `Sprint ${ending}. ${items(carriedOver)} moved to ${toSprint ? toSprint.name : "the top of the backlog"}`;
};

// "Carried over ×2" on a task a completed or cancelled sprint left unfinished (`carriedOverCount`); subtasks move with
// their parent and never show it
export const carriedOverLabel = (task) =>
  task?.parentTaskId == null && task?.carriedOverCount > 0 ? `Carried over ×${task.carriedOverCount}` : "";

// tasks without story points; like the backend's `unestimatedTaskIds`, 0 is an estimate
export const countUnestimated = (tasks) => tasks.filter((task) => task.estimate == null || task.estimate === "").length;

// A list's work per stage for StageBar: { TODO, IN_PROGRESS, DONE, total, byPoints }, in points, or in tasks while
// nothing is estimated. `tasks` come from describeTasks, so each has its `stage`.
export const workByStage = (tasks) => {
  const byPoints = sumEstimates(tasks) > 0;
  const amount = (list) => (byPoints ? sumEstimates(list) : list.length);
  const inStage = (stage) => amount(tasks.filter((task) => task.stage === stage));
  return { TODO: inStage("TODO"), IN_PROGRESS: inStage("IN_PROGRESS"), DONE: inStage("DONE"), total: amount(tasks), byPoints };
};

// an ended sprint's frozen points for StageBar: what it got done, and what it carried over as the rest (TODO). null
// when either isn't recorded (an imported sprint), so it never shows as 0
export const sprintResult = (sprint) => {
  if (sprint.completedPoints == null || sprint.unfinishedPoints == null) return null;
  const done = Number(sprint.completedPoints);
  const unfinished = Number(sprint.unfinishedPoints);
  return { DONE: done, IN_PROGRESS: 0, TODO: unfinished, total: done + unfinished };
};

// The active sprint's numbers worth saying, for Facts: what it committed to and the change since, its capacity (amber
// once over) and the tasks without points. Anything not set or zero is left out.
export const sprintFacts = (sprint) => {
  const now = Number(sprint.selectedPoints ?? 0);
  const committed = sprint.committedPoints == null ? null : Number(sprint.committedPoints);
  const change = committed === null ? 0 : now - committed;
  const capacity = sprint.capacity == null ? null : Number(sprint.capacity);
  const unestimated = sprint.unestimatedTaskIds?.length ?? 0;
  return [
    committed !== null && committed + now > 0 && `${formatEstimate(committed)} pts committed at the start`,
    change !== 0 && `${change > 0 ? "+" : "−"}${formatEstimate(Math.abs(change))} pts since`,
    capacity !== null &&
      (now > capacity
        ? { text: `${formatEstimate(now - capacity)} pts over capacity`, warn: true, hint: `Capacity: ${formatEstimate(capacity)} pts` }
        : `Capacity ${formatEstimate(capacity)} pts`),
    unestimated > 0 && { text: `${unestimated} not estimated`, warn: true, hint: "Tasks without story points, not counted" },
  ].filter(Boolean);
};

// The words next to the active sprint's day-strip, the number apart from the rest: "Day 4" "of 14 · 11 left", or, with
// `late`, "2 days" "past the end date". `days` comes from sprintDays; `overdue` is the backend's word, which can be a
// day ahead of the browser's. null without dates.
export const sprintDayCount = (days, overdue = false) => {
  if (!days) return null;
  if (days.overdue > 0) {
    return { strong: `${days.overdue} ${days.overdue === 1 ? "day" : "days"}`, rest: "past the end date", late: true };
  }
  if (overdue) return { strong: "Past end date", rest: "", late: true };
  if (days.current < 0) return { strong: "Not started yet", rest: "", late: false };
  const left = days.total - days.current;
  return { strong: `Day ${days.current + 1}`, rest: `of ${days.total} · ${left === 1 ? "last day" : `${left} left`}`, late: false };
};

/**
 * What the Create / Edit sprint window sends (sprints-docs §2). Creating sends every field ("" becomes null, so the
 * backend picks the name and the dates). Editing is a partial update: a blank name is left out, dates go as a pair
 * or not at all, and an emptied capacity is `clearCapacity: true` (a null capacity would mean "unchanged").
 */
export const sprintRequest = (values, { editing = false } = {}) => {
  const name = values.name.trim();
  const capacity = values.capacity === "" || values.capacity == null ? null : Number(values.capacity);
  const dates = values.startDate && values.endDate ? { startDate: values.startDate, endDate: values.endDate } : {};
  if (!editing) {
    return { name: name || null, goal: values.goal.trim(), capacity, startDate: null, endDate: null, ...dates };
  }
  return {
    ...(name && { name }),
    goal: values.goal.trim(),
    ...(capacity === null ? { clearCapacity: true } : { capacity }),
    ...dates,
  };
};

/**
 * The capacity suggestion (sprints-docs §3) in words: { suggested, text }. `suggested` is null before the project
 * has a completed sprint, since the suggestion comes from the average velocity of the last up to three.
 */
export const capacitySummary = (suggestion) => {
  const days = `${suggestion.availablePersonDays} of ${suggestion.normalPersonDays} person-days available`;
  if (suggestion.suggestedCapacity == null) {
    return { suggested: null, text: `No suggestion yet: it needs at least one completed sprint. ${days}.` };
  }
  return {
    suggested: suggestion.suggestedCapacity,
    text: `Average velocity ${formatEstimate(suggestion.averageVelocity)} points over the last completed sprints · ${days}`,
  };
};
