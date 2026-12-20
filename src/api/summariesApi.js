import api from "./client";

// The Assistant's shared progress summaries (PMP-199, backend docs/ai-docs.md §14.6-§14.8). One latest PROJECT and
// WEEKLY summary per project and one SPRINT summary per sprint, the same for every member (Viewers too). Built from the
// reports and the shared risk findings only, never from anyone's workload.

// { summary } with summary null when none was generated yet. Never calls the LLM and has no cooldown.
// `sprintId` only for SPRINT (left out: the active sprint)
export const getLatestSummary = (projectId, kind, { sprintId } = {}, signal) =>
  api
    .get(`/projects/${projectId}/ai/summaries/${kind}`, { params: { sprintId }, signal })
    .then((res) => res.data);

// generates (or regenerates) and answers the new SummaryResponse. When the LLM is off, unavailable or over budget the
// backend writes a "Basic summary" from a template instead: still a success. 429 AI_SUMMARY_COOLDOWN (with Retry-After
// in seconds) when the caller generated this kind less than 10 minutes ago
export const generateSummary = (projectId, kind, { sprintId } = {}) =>
  api
    .post(`/projects/${projectId}/ai/summaries/${kind}/generate`, null, { params: { sprintId }, timeout: 70_000 })
    .then((res) => res.data);
