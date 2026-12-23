import api from "./client";

// Project health (R24, PMP-57), see the backend's docs/project-health-docs.md (summary in docs/archive/dev-docs/project-health.md).
// Nothing is stored: the backend works out the label and the four signals on every request, with the same code as
// the Timeline, Workload, Milestones and Burndown pages. Project members only; a workspace admin outside gets 404.

// { projectId, lifecycleStatus, today, label, reasons, signals } (signals is null for a completed / archived project)
export const getProjectHealth = (projectId, signal) =>
  api.get(`/projects/${projectId}/health`, { signal }).then((res) => res.data);

// the labels for the project cards on one page of the workspace's list: 1 to 100 ids (healthBatchIds), answered in
// their order. A project the caller isn't in (or doesn't exist) is left out, without an error.
// The ids go as one comma list, so axios doesn't send `ids[]=`
export const getProjectsHealth = (workspaceId, ids, signal) =>
  api
    .get(`/workspaces/${workspaceId}/projects/health`, { params: { ids: ids.join(",") }, signal })
    .then((res) => res.data);
