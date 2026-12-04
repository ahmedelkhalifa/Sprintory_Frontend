import api from "./client";

// Time logging (PMP-49), see the backend's docs/time-logging-docs.md. Task ids include subtasks; the server takes the
// project and the author from the task and the login, so a body never has them. Everyone in the project reads the
// summary and their own entries; logging needs LOG_TIME (not Viewers), and editing / deleting also your own entry.

// fired on window after a time entry is added, changed or deleted, with { detail: { taskId, parentTaskId } }: an open
// total of that task, or of its parent (whose total includes its subtasks), loads again. useTimeLogged listens for it
export const TIME_LOGGED = "time:logged";

// `task` is { id, parentTaskId } (a task or subtask response): the entry's task, and whose totals moved
const changed = (task) =>
  window.dispatchEvent(new CustomEvent(TIME_LOGGED, { detail: { taskId: task.id, parentTaskId: task.parentTaskId ?? null } }));

// body: { workDate: "2026-11-28", minutes: 90, note: "…" | null } (timeEntryRequest in utils/timeLog.js) → the entry
export const createTimeEntry = (task, body) =>
  api.post(`/tasks/${task.id}/time-entries`, body).then((res) => {
    changed(task);
    return res.data;
  });

// replaces every field (send them all; no note clears it) → the entry
export const updateTimeEntry = (task, entryId, body) =>
  api.put(`/time-entries/${entryId}`, body).then((res) => {
    changed(task);
    return res.data;
  });

// a soft delete with no undo in this story; a second delete is 404
export const deleteTimeEntry = (task, entryId) =>
  api.delete(`/time-entries/${entryId}`).then(() => changed(task));

// the caller's own entries on this task only (a parent's list has none of its subtasks'), newest work day first:
// a plain array, not a page
export const listMyTimeEntries = (taskId, signal) =>
  api.get(`/tasks/${taskId}/time-entries`, { params: { mine: true }, signal }).then((res) => res.data);

// { ownMinutes, subtasksMinutes, totalMinutes, canLog, today }: everyone's time, worked out on each request.
// `canLog` = LOG_TIME, a member, and neither the project nor the workspace read-only. `today` is the server's day
export const getTimeSummary = (taskId, signal) =>
  api.get(`/tasks/${taskId}/time-summary`, { signal }).then((res) => res.data);

// Time reports (PMP-50, backend time-reporting-docs). Read-only; both answer the same report object:
// { entries: PageResponse of { id, taskId, taskKey, taskTitle, user: { id, name }, workDate, minutes, note },
//   totalMinutes, byUser: [{ user, totalMinutes }], byTask: [{ taskId, taskKey, taskTitle, totalMinutes }],
//   byDay: [{ workDate, totalMinutes }], from, to, canViewAll }. The totals and groups cover every matching entry,
// not just the page; entries are newest work date first.

// everyone's entries of the task and its direct subtasks, for TIME_VIEW_ALL (anyone else: 403). `scope=all` is an
// explicit opt-in: the personal list above never sends it. All work dates; takes only page and size
export const getTaskTimeReport = (taskId, { page = 0, size = 50 } = {}, signal) =>
  api.get(`/tasks/${taskId}/time-entries`, { params: { scope: "all", page, size }, signal }).then((res) => res.data);

// the project's entries (this project only), filtered; params from timeReportParams in utils/timeReport.js:
// { userId, taskId, q, sprintId, milestoneId, from, to, page, size }. Without TIME_VIEW_ALL only the caller's own
// entries come back and another userId is 403; sprintId in a Kanban project is 400
export const getProjectTimeReport = (projectId, params, signal) =>
  api.get(`/projects/${projectId}/time-entries`, { params, signal }).then((res) => res.data);
