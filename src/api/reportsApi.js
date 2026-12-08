import api from "./client";

// Progress, Sprint and Workload history reports (R22, PMP-55, backend reports-docs.md).
// Read-only: all totals, percentages and buckets are computed by the backend.

// params: { from?, to?, sprintId?, milestoneId? }
export const getProgressReport = (projectId, params = {}, signal) =>
    api.get(`/projects/${projectId}/reports/progress`, { params, signal }).then((res) => res.data);

// started sprints only (ACTIVE, COMPLETED, CANCELLED); 409 CONFLICT for PLANNED
export const getSprintReport = (sprintId, signal) =>
    api.get(`/sprints/${sprintId}/report`, { signal }).then((res) => res.data);

// params: { from?, to? }; returns scope ALL (PM/PO/SM) or OWN (Developer/Member); 403 for Viewer
export const getWorkloadHistoryReport = (projectId, params = {}, signal) =>
    api.get(`/projects/${projectId}/reports/workload-history`, { params, signal }).then((res) => res.data);