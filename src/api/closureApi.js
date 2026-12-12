import api from "./client";

// The frozen closure summary of a completed project (PMP-186). Read access is VIEW_WORK. A snapshot saved at completion,
// never recalculated; a reopened and completed again project has one per completion.

// the latest { id, summary: {...} }; 404 RESOURCE_NOT_FOUND when the project has none (an archived active project,
// or one completed before summaries existed)
export const getClosureSummary = (projectId, signal) =>
  api.get(`/projects/${projectId}/closure-summary`, { signal }).then((res) => res.data);

// the ids of every saved summary, newest first (empty when none)
export const listClosureSummaryIds = (projectId, signal) =>
  api.get(`/projects/${projectId}/closure-summaries`, { signal }).then((res) => res.data);

export const getClosureSummaryById = (projectId, summaryId, signal) =>
  api.get(`/projects/${projectId}/closure-summaries/${summaryId}`, { signal }).then((res) => res.data);
