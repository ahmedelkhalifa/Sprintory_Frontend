import api from "./client";

// Allocations (R20, PMP-52), see the backend's docs/allocations-docs.md (summary in docs/archive/dev-docs/allocations.md).
// An allocation is a planned share (1–100% of full time) of a person for a project, or for a top-level task inside
// it, over a period. Writes need ALLOCATION_MANAGE; reading follows the response's `scope` (ALL or the caller's OWN).

// fired on window after an allocation is created, changed or deleted, with { detail: { projectId } }: the open
// Allocations page, the task's section and the Team capacity card of that project load again
export const ALLOCATIONS_CHANGED = "allocations:changed";

const changed = (projectId) => window.dispatchEvent(new CustomEvent(ALLOCATIONS_CHANGED, { detail: { projectId } }));

// { scope, canManage, today, people: [{ user, current, allocations }] }
export const listAllocations = (projectId, signal) =>
  api.get(`/projects/${projectId}/allocations`, { signal }).then((res) => res.data);

// body: { userId, taskId, percent, startDate, endDate, note } (allocationRequest) → { allocation, warnings }
export const createAllocation = (projectId, body) =>
  api.post(`/projects/${projectId}/allocations`, body).then((res) => {
    changed(projectId);
    return res.data;
  });

// body: { percent, startDate, endDate, note }: replaces all four; the person and the task never change
export const updateAllocation = (projectId, allocationId, body) =>
  api.put(`/allocations/${allocationId}`, body).then((res) => {
    changed(projectId);
    return res.data;
  });

export const deleteAllocation = (projectId, allocationId) =>
  api.delete(`/allocations/${allocationId}`).then(() => changed(projectId));

// the dialog's live check, before saving: { peakDate, thisProject, otherProjects, total, warnings }.
// params: { userId, startDate, endDate?, percent, taskId?, excludeAllocationId? } (allocationLoadParams)
export const getAllocationLoad = (projectId, params, signal) =>
  api.get(`/projects/${projectId}/allocations/load`, { params, signal }).then((res) => res.data);

// a top-level task's allocations: { scope, canManage, allocations }
export const listTaskAllocations = (taskId, signal) =>
  api.get(`/tasks/${taskId}/allocations`, { signal }).then((res) => res.data);

// the Overview's Team capacity card: { scope, canManage, weekStart, weekEnd, allocatedThisWeek, myAllocationThisWeek },
// plus PMP-53's { workloadScope, overallocatedCount, topLoadedThisWeek, myPeakNext8Weeks } (null without workload access)
export const getTeamCapacitySummary = (projectId, signal) =>
  api.get(`/projects/${projectId}/team-capacity/summary`, { signal }).then((res) => res.data);

// the Workload page (PMP-53, backend workload-docs.md): read-only, computed by the backend.
// params: { granularity: "week" | "day", from?, to? } (workloadParams; both dates or neither)
// → { scope, canManage, today, granularity, from, to, people: [{ userId, name, openTasks, buckets }], warnings }
export const getWorkload = (projectId, params, signal) =>
  api.get(`/projects/${projectId}/workload`, { params, signal }).then((res) => res.data);
