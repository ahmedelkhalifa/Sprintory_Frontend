import api from "./client";

// The Assistant's insights (R32–R37, PMP-192), see the backend's docs/ai-docs.md (summary in dev-docs/assistant.md).
// Nothing is stored but the caller's own dismissals: the backend works the insights out on every request.
// Project members with VIEW_WORK only; anyone else, a workspace admin outside the project too, gets 404.

// { insights, today }, already sorted (severity, then score). `type` is one INSIGHT_TYPES value or left out for all;
// `dismissed` true answers only the insights the caller dismissed, false (the default) only the others
export const listInsights = (projectId, { type, dismissed = false } = {}, signal) =>
  api.get(`/projects/${projectId}/ai/insights`, { params: { type, dismissed }, signal }).then((res) => res.data);

// a key has colons in it, so it is encoded as one path segment; it is sent back exactly as the list gave it
const dismissalPath = (projectId, key) => `/projects/${projectId}/ai/insights/${encodeURIComponent(key)}/dismissal`;

// hides the insight for the caller only, until its facts (and so its key) change. 404 when the insight isn't current
// any more, 409 in a read-only project
export const dismissInsight = (projectId, key) => api.put(dismissalPath(projectId, key));

// undo: fine when it was already undone
export const restoreInsight = (projectId, key) => api.delete(dismissalPath(projectId, key));
