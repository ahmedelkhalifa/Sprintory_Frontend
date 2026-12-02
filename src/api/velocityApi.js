import api from "./client";

// Velocity (R17, PMP-42, backend burndown-docs.md §4): committed and completed story points of the last `limit`
// completed sprints, oldest first, and the average of the last 3. Needs VIEW_WORK (Viewers too); a workspace admin
// outside the project gets 403, someone who can't see the project 404, a Kanban project 400.

// { sprints: [{ id, name, committedPoints, completedPoints, completedAt }], averageVelocity, averageOf }
export const getVelocity = (projectId, { limit } = {}, signal) =>
  api.get(`/projects/${projectId}/velocity`, { params: { limit }, signal }).then((res) => res.data);
