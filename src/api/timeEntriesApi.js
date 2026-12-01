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
