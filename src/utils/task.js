import { PERMISSIONS } from "../constants/projects.js";
import { can, projectPath } from "./project.js";
import { dependencyHistoryLine } from "./dependency.js";
import { formatDate, formatMinutes } from "./format.js";
import { timeHistoryValue } from "./timeLog.js";

// the full task page (built separately); the drawer links to it
export const taskPath = (workspace, project, taskId) => `${projectPath(workspace, project)}/tasks/${taskId}`;

// tasks without an estimate count as 0
export const sumEstimates = (tasks) => tasks.reduce((sum, task) => sum + (Number(task.estimate) || 0), 0);

// "3", or "" for no estimate; sums are rounded so 0.1 + 0.2 shows as "0.3"
export const formatEstimate = (value) =>
  value == null || value === "" ? "" : String(Math.round(Number(value) * 100) / 100);

// puts `item` into `list` right after the element with id `afterId` (null = first; unknown = last),
// like the backend's moves
export const insertAfter = (list, item, afterId, idOf = (x) => x.id) => {
  const next = list.filter((x) => idOf(x) !== idOf(item));
  if (afterId === null) return [item, ...next];
  const index = next.findIndex((x) => idOf(x) === afterId);
  next.splice(index === -1 ? next.length : index + 1, 0, item);
  return next;
};

/**
 * The Backlog tab's data is { tasks, sprints }: `tasks` are the project's tasks in backlog order (from the backend),
 * `sprints` the planned and active sprints, each with the ordered `taskIds` it holds.
 * backlogView turns that into the lists on screen: { sprints: [{ ...sprint, tasks }], backlog }, where the backlog is
 * every task in no sprint. Ids of deleted tasks are skipped.
 * A done item of a completed or cancelled sprint stays linked to it (`sprintId`), but ended sprints aren't listed:
 * it isn't backlog work and can't be moved (409), so it's left out. A task just moved out of a listed sprint still
 * has that sprint's id until the next load, and does show in the backlog.
 */
export const backlogView = ({ tasks, sprints }) => {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const planned = new Set(sprints.flatMap((sprint) => sprint.taskIds));
  const listed = new Set(sprints.map((sprint) => sprint.id));
  const inEndedSprint = (task) => task.sprintId != null && !listed.has(task.sprintId);
  return {
    sprints: sprints.map((sprint) => ({
      ...sprint,
      tasks: sprint.taskIds.map((id) => byId.get(id)).filter(Boolean),
    })),
    backlog: tasks.filter((task) => !planned.has(task.id) && !inEndedSprint(task)),
  };
};

// which list a task is in: { task, sprintId (null = backlog), index } in the view, or null
export const findTask = (view, taskId) => {
  const inBacklog = view.backlog.findIndex((task) => task.id === taskId);
  if (inBacklog !== -1) return { task: view.backlog[inBacklog], sprintId: null, index: inBacklog };
  for (const sprint of view.sprints) {
    const index = sprint.tasks.findIndex((task) => task.id === taskId);
    if (index !== -1) return { task: sprint.tasks[index], sprintId: sprint.id, index };
  }
  return null;
};

/**
 * Moves a task in the Backlog tab's data ({ tasks, sprints }) and returns new data.
 * `sprintId` null is the backlog; `afterTaskId` null puts the task first in that list.
 * Inside the backlog it changes the backlog order. Taken out of a sprint, a task goes back to its own place in the
 * backlog (its rank never changed), so `afterTaskId` is ignored then. Unknown tasks or sprints change nothing.
 */
export const moveInBacklog = (state, { taskId, sprintId = null, afterTaskId = null }) => {
  if (!state.tasks.some((task) => task.id === taskId)) return state;
  if (sprintId !== null && !state.sprints.some((sprint) => sprint.id === sprintId)) return state;
  const fromSprint = state.sprints.find((sprint) => sprint.taskIds.includes(taskId));

  const sprints = state.sprints.map((sprint) => {
    if (sprint.id === sprintId) return { ...sprint, taskIds: insertAfter(sprint.taskIds, taskId, afterTaskId, (id) => id) };
    if (sprint === fromSprint) return { ...sprint, taskIds: sprint.taskIds.filter((id) => id !== taskId) };
    return sprint;
  });
  if (sprintId !== null || fromSprint) return { ...state, sprints };

  // inside the backlog: the order of all tasks is the backlog order, sprint tasks only sit hidden in between
  const task = state.tasks.find((t) => t.id === taskId);
  return { ...state, tasks: insertAfter(state.tasks, task, afterTaskId) };
};

// ordering the backlog is the Product Owner's (R13); anything touching a sprint is planning (R14)
export const movePermission = (fromSprintId, toSprintId) =>
  fromSprintId === null && toSprintId === null ? PERMISSIONS.MANAGE_BACKLOG : PERMISSIONS.MANAGE_SPRINTS;

export const canMoveTask = (project, fromSprintId, toSprintId) =>
  can(project, movePermission(fromSprintId, toSprintId));

// a column's category (TODO / IN_PROGRESS / DONE). A backend from before R16 sends none: then the first column
// is "to do", the last "done" and the rest "in progress"
export const columnCategory = (column, columns) => {
  if (column.category) return column.category;
  const index = columns.findIndex((c) => c.id === column.id);
  if (index === columns.length - 1) return "DONE";
  if (index === 0) return "TODO";
  return "IN_PROGRESS";
};

// a task's stage is its column's category
export const taskStage = (statusId, columns) => {
  const column = columns.find((c) => c.id === statusId);
  return column ? columnCategory(column, columns) : "IN_PROGRESS";
};

// how full a status's circle is (0..1): empty for To do, full for Done; the "in progress" columns fill from half
// up in board order (one: 1/2; two: 1/2, 3/4; ...)
export const statusFill = (statusId, columns) => {
  const stage = taskStage(statusId, columns);
  if (stage === "TODO") return 0;
  if (stage === "DONE") return 1;
  const working = columns.filter((column) => columnCategory(column, columns) === "IN_PROGRESS");
  const index = Math.max(0, working.findIndex((column) => column.id === statusId));
  return 0.5 + (0.5 * index) / Math.max(1, working.length);
};

const DAY_MS = 24 * 60 * 60 * 1000;
const dayNumber = (isoDate) => Math.round(Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS);
const dayCount = (count) => `${count} day${count === 1 ? "" : "s"}`;

// the line under a task's two dates, like "7 days · due in 9 days"; `today` is the user's own day (localIsoDate).
// "" until both dates are set
export const scheduleSummary = (startDate, dueDate, today) => {
  if (!startDate || !dueDate) return "";
  const length = dayNumber(dueDate) - dayNumber(startDate);
  const left = dayNumber(dueDate) - dayNumber(today);
  let due;
  if (left === 0) due = "due today";
  else if (left === 1) due = "due tomorrow";
  else if (left > 0) due = `due in ${dayCount(left)}`;
  else due = `due ${dayCount(-left)} ago`;
  return `${length === 0 ? "Same day" : dayCount(length)} · ${due}`;
};

// adds what the screens show but the task response only refers to: the assignee (from the member list) and the stage
export const taskAssigneeIds = (task) => [...new Set(Array.isArray(task.assigneeIds)
  ? task.assigneeIds : task.assigneeId == null ? [] : [task.assigneeId])].sort((a, b) => a - b);
export const findAssignees = (task, people = []) => taskAssigneeIds(task).map((id) => findAssignee(id, people));
export const reportAssignees = (task) => (task.assignees ?? (task.assignee ? [task.assignee] : []))
  .map(({ id, name }) => ({ userId: id, firstName: name }));
const assignmentChange = (task, values, changes) => {
  if (Array.isArray(values.assigneeIds)) {
    const ids = taskAssigneeIds(values);
    if (!sameLabels(ids, taskAssigneeIds(task))) changes.assigneeIds = ids;
  } else if (values.assigneeId !== (task.assigneeId ?? null)) {
    if (values.assigneeId === null) changes.clearAssignee = true;
    else changes.assigneeId = values.assigneeId;
  }
};

export const describeTasks = (tasks, { members = [], columns = [] }) => {
  const people = new Map(members.map((member) => [member.userId, member]));
  return tasks.map((task) => ({
    ...task,
    assignee: task.assigneeId == null ? null : (people.get(task.assigneeId) ?? { userId: task.assigneeId }),
    ...(Array.isArray(task.assigneeIds) && { assignees: taskAssigneeIds(task).map((id) => people.get(id) ?? { userId: id }) }),
    stage: taskStage(task.statusId, columns),
    // how full its status circle is (StatusIcon), for the lists that show the status as one
    fill: statusFill(task.statusId, columns),
  }));
};

const sameLabels = (a, b) => a.length === b.length && a.every((label, i) => label === b[i]);

// a task's current values in the form's shape, the one taskChanges and validateTask take. The task page edits one
// field at a time: it overrides that field and sends taskChanges(task, { ...taskValues(task), field })
export const taskValues = (task) => ({
  title: task.title,
  description: task.description ?? "",
  type: task.type,
  priority: task.priority,
  statusId: task.statusId,
  estimate: task.estimate ?? "",
  labels: task.labels ?? [],
  assigneeId: task.assigneeId ?? null,
  ...(Array.isArray(task.assigneeIds) && { assigneeIds: taskAssigneeIds(task) }),
  startDate: task.startDate ?? "",
  dueDate: task.dueDate ?? "",
});

// The dates into a PATCH body (backend schedule-docs §1): the backend takes them only as a pair, so both go when
// either changed, and `clearDates` when both were emptied. Values without dates (a form that doesn't show them)
// leave them alone. validateTask has already checked the pair
const datesChange = (task, values, changes) => {
  if (values.startDate === undefined && values.dueDate === undefined) return;
  const start = values.startDate ?? "";
  const due = values.dueDate ?? "";
  if (start === (task.startDate ?? "") && due === (task.dueDate ?? "")) return;
  if (!start && !due) changes.clearDates = true;
  else Object.assign(changes, { startDate: start, dueDate: due });
};

// the description into a PATCH body (tasks and subtasks): only when it changed, `clearDescription` when emptied.
// The values hold richTextValue's string: "" or the TipTap JSON
const descriptionChange = (task, values, changes) => {
  const description = (values.description ?? "").trim();
  if (description === (task.description ?? "")) return;
  if (description) changes.description = description;
  else changes.clearDescription = true;
};

/**
 * The PATCH body for the task form: only the fields that changed. Emptied fields are sent as the backend's clear
 * flags (`clearAssignee`, `clearEstimate`, `clearDescription`, `clearDates`), because null there means "unchanged".
 * `values` are the form's: strings for title, description, estimate and the dates ("YYYY-MM-DD" or ""),
 * `assigneeId` a number or null.
 */
export const taskChanges = (task, values) => {
  const changes = {};
  const title = values.title.trim();
  if (title !== task.title) changes.title = title;
  for (const field of ["type", "priority", "statusId"]) {
    if (values[field] !== task[field]) changes[field] = values[field];
  }

  descriptionChange(task, values, changes);

  const estimate = values.estimate === "" ? null : Number(values.estimate);
  if (estimate !== (task.estimate ?? null)) {
    if (estimate === null) changes.clearEstimate = true;
    else changes.estimate = estimate;
  }

  assignmentChange(task, values, changes);

  const labels = [...values.labels].sort();
  if (!sameLabels(labels, [...(task.labels ?? [])].sort())) changes.labels = labels;

  datesChange(task, values, changes);
  return changes;
};

// ----- subtasks (backend tasks-docs §10): title, status, assignee and a time estimate in minutes, nothing else -----

// a subtask's values in the form's shape, the one subtaskChanges and validateSubtask take
export const subtaskValues = (subtask) => ({
  title: subtask.title,
  statusId: subtask.statusId,
  assigneeId: subtask.assigneeId ?? null,
  ...(Array.isArray(subtask.assigneeIds) && { assigneeIds: taskAssigneeIds(subtask) }),
  estimateMinutes: subtask.estimateMinutes ?? "",
  description: subtask.description ?? "",
});

// The PATCH body for a subtask: only what changed. An emptied assignee, time or description goes as
// `clearAssignee` / `clearEstimateMinutes` / `clearDescription`, because null there means "unchanged"
export const subtaskChanges = (subtask, values) => {
  const changes = {};
  const title = values.title.trim();
  if (title !== subtask.title) changes.title = title;
  if (values.statusId !== subtask.statusId) changes.statusId = values.statusId;

  assignmentChange(subtask, values, changes);

  const blank = values.estimateMinutes === "" || values.estimateMinutes == null;
  const minutes = blank ? null : Number(values.estimateMinutes);
  if (minutes !== (subtask.estimateMinutes ?? null)) {
    if (minutes === null) changes.clearEstimateMinutes = true;
    else changes.estimateMinutes = minutes;
  }
  descriptionChange(subtask, values, changes);
  return changes;
};

// a time estimate in minutes the way people read it (it lives in format.js, next to the other formats)
export { formatMinutes };

// a parent's "3 / 5 done" from its response (the backend counts subtasks in Done-category columns)
export const subtaskProgress = (task) => {
  const total = task.subtaskTotal ?? 0;
  const done = Math.min(task.subtaskDone ?? 0, total);
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
};

// is this the backend's "the parent still has open subtasks" refusal (tasks-docs.md §10.3)? Then the move needs
// a confirmation (OpenSubtasksDialog) and goes again with `confirmOpenSubtasks: true`
export const needsSubtaskConfirmation = (err) => err?.response?.data?.code === "OPEN_SUBTASKS_CONFIRMATION_REQUIRED";

// the delete confirmation's text; deleting a parent deletes its subtasks too (backend tasks-docs.md).
// No "can't be undone": the snackbar after it offers Undo (restoreTask)
export const deleteTaskMessage = (task) => {
  const subtasks = task.subtaskTotal ?? 0;
  const also = subtasks > 0 ? ` Its ${subtasks === 1 ? "subtask" : `${subtasks} subtasks`} will be deleted too.` : "";
  return `${task.key} "${task.title}" will be deleted.${also}`;
};

// a task response only has assigneeId: the loaded people name them, or at least give the id (null = unassigned)
export const findAssignee = (assigneeId, people = []) =>
  assigneeId == null ? null : (people.find((person) => person.userId === assigneeId) ?? { userId: assigneeId });

// several loads of the same feed (page 0 again after a save, plus older pages) as one list, newest first like the
// backend (occurredAt, then id, both descending), each entry once. The feed is append-only, so an entry never
// changes between loads
export const mergeHistory = (...lists) => {
  const byId = new Map();
  for (const entry of lists.flat()) byId.set(entry.id, entry);
  return [...byId.values()].sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt) || b.id - a.id);
};

// what a changed field is called in a history line
const HISTORY_FIELDS = {
  TITLE: "title",
  TYPE: "type",
  PRIORITY: "priority",
  STATUS: "status",
  ESTIMATE: "story points",
  ESTIMATE_MINUTES: "time estimate",
  LABELS: "labels",
  // the Timeline's dates (backend schedule-docs §1): ISO dates or null
  START_DATE: "start date",
  DUE_DATE: "due date",
  // its own line in historyLine ("added it to milestone X"); the name is the fallback
  MILESTONE: "milestone",
};

// fields whose values are ISO dates ("2026-11-10"), shown as "Nov 10, 2026"
const DATE_FIELDS = new Set(["START_DATE", "DUE_DATE"]);

// enum values come as stored ("HIGHEST"); every type and priority label is the value in sentence case
const enumLabel = (value) => value.charAt(0) + value.slice(1).toLowerCase();

const historyValue = (field, value) => {
  if (value == null || value === "") return "None";
  if (field === "TYPE" || field === "PRIORITY") return enumLabel(value);
  if (field === "ESTIMATE_MINUTES") return formatMinutes(value);
  if (DATE_FIELDS.has(field)) return formatDate(value) || value;
  return value;
};

/**
 * One entry of a task's activity feed (backend task-history-docs.md §3–4) as the words after the person's name:
 * { text } and, for a change from one value to another, `from` / `to` plus `kind` ("status": column chips,
 * "values": plain text). `subtask` says whether the feed is a subtask's ("created the subtask").
 */
export const historyLine = (entry, { subtask = false } = {}) => {
  const { type, field, oldValue, newValue } = entry;
  switch (type) {
    case "CREATED":
      return { text: `created the ${subtask ? "subtask" : "task"}` };
    case "RESTORED":
      return { text: `restored the ${subtask ? "subtask" : "task"}` };
    case "COMMENT_DELETED":
      return { text: "deleted a comment" };
    // the value is the subtask's key and title, e.g. "MOB-57 Write tests"
    case "SUBTASK_ADDED":
      return { text: `added subtask ${newValue ?? ""}`.trim() };
    case "SUBTASK_REMOVED":
      return { text: `removed subtask ${oldValue ?? ""}`.trim() };
    // the value is the file's name then; only words, since the file may be gone
    case "ATTACHMENT_ADDED":
      return { text: `attached ${newValue ?? oldValue ?? "a file"}` };
    case "ATTACHMENT_REMOVED":
      return { text: `removed the attachment ${newValue ?? oldValue ?? ""}`.trim() };
    // a project file put on or taken off the task (backend project-files-docs §4): the name it had then, never a
    // link (refId is the project file, which may be deleted or renamed since)
    case "PROJECT_FILE_ATTACHED":
      return { text: `attached project file ${newValue ?? ""}`.trim() };
    case "PROJECT_FILE_DETACHED":
      return { text: `removed project file ${oldValue ?? ""}`.trim() };
    // taken into or out of a sprint after it started (backend sprints-docs §4): the sprint's name is in newValue
    // when added, in oldValue when removed
    case "SPRINT_SCOPE_CHANGED":
      return newValue != null ? { text: `added it to ${newValue}` } : { text: `removed it from ${oldValue ?? "the sprint"}` };
    // unfinished when its sprint ended (§2): from the closed sprint (oldValue) to another sprint or the backlog (null).
    // `sprintId` is the ended sprint (refId), whose page the history links to
    case "CARRIED_OVER":
      return {
        text: `carried it over from ${oldValue ?? "a sprint"} to ${newValue ?? "the backlog"}`,
        ...(entry.refId != null && { sprintId: entry.refId }),
      };
    // a dependency added or removed (backend dependencies-docs §7): the other task's key, linked through refId
    case "DEPENDENCY_ADDED":
    case "DEPENDENCY_REMOVED":
      return dependencyHistoryLine(entry);
    // someone's logged time (backend time-logging-docs §5), "1h 30m on 2026-11-28": only words, never a link, since
    // entries are private to their author; refId is the entry, not a task
    case "TIME_ENTRY_ADDED":
      return { text: `logged ${timeHistoryValue(newValue) || "time"}` };
    case "TIME_ENTRY_CHANGED":
      return { text: "changed logged time", from: timeHistoryValue(oldValue), to: timeHistoryValue(newValue), kind: "values" };
    case "TIME_ENTRY_DELETED":
      return { text: `deleted logged time ${timeHistoryValue(oldValue)}`.trim() };
    case "FIELD_CHANGED":
      break;
    default:
      return { text: "updated the task" }; // a type added after this was written
  }

  if (field === "DESCRIPTION") return { text: "changed the description" };
  // a project completed with "Close as Won't do" sets the resolution; reopening clears it (backend PMP-186)
  if (field === "RESOLUTION") {
    return newValue != null
      ? { text: "closed it as Won't do" }
      : { text: "cleared the Won't do resolution" };
  }
  if (field === "ASSIGNEE") {
    if (oldValue == null && newValue != null) return { text: `assigned it to ${newValue}` };
    if (newValue == null && oldValue != null) return { text: `unassigned ${oldValue}` };
    return { text: "changed the assignee", from: historyValue(field, oldValue), to: historyValue(field, newValue), kind: "values" };
  }
  // linked to a milestone, unlinked, or moved to another (backend milestones-docs §6): the values are milestone names
  if (field === "MILESTONE") {
    if (oldValue == null && newValue != null) return { text: `added it to milestone ${newValue}` };
    if (newValue == null && oldValue != null) return { text: `removed it from milestone ${oldValue}` };
    return { text: "changed the milestone", from: historyValue(field, oldValue), to: historyValue(field, newValue), kind: "values" };
  }
  const name = HISTORY_FIELDS[field];
  if (!name) return { text: "updated the task" };
  return {
    text: `changed the ${name}`,
    from: historyValue(field, oldValue),
    to: historyValue(field, newValue),
    kind: field === "STATUS" ? "status" : "values",
  };
};

// every label used in these tasks, for the label picker's suggestions
export const projectLabels = (tasks) =>
  [...new Set(tasks.flatMap((task) => task.labels ?? []))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );

const LABEL_TONES = ["primary.main", "success.main", "warning.main", "error.main", "info.main", "secondary.main"];

// the same label always gets the same color
export const labelTone = (label) => {
  let hash = 0;
  for (const ch of label.toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return LABEL_TONES[Math.abs(hash) % LABEL_TONES.length];
};
