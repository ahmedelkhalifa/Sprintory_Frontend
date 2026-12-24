import api from "./client";

// the burndown of a started sprint (backend burndown-docs.md; see docs/features/reporting-and-analytics.md).
// unit: points | tasks, days: working | calendar. 409 CONFLICT for a planned sprint
export const getBurndown = (sprintId, { unit, days }, signal) =>
  api.get(`/sprints/${sprintId}/burndown`, { params: { unit, days }, signal }).then((res) => res.data);
