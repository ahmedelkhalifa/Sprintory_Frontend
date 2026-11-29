import api from "./client";
import VELOCITY_SAMPLE from "./velocitySample";

// Velocity (R17, PMP-42, backend burndown-docs.md §4): committed and completed story points of the last `limit`
// completed sprints, oldest first, and the average of the last 3. Needs VIEW_WORK (Viewers too); a workspace admin
// outside the project gets 403, someone who can't see the project 404, a Kanban project 400.

// TEMP: until the backend (PMP-156) is built, VITE_MOCK_VELOCITY=true shows the contract's example.
// ?. keeps this safe outside Vite (the unit tests)
const USE_SAMPLE = import.meta.env?.VITE_MOCK_VELOCITY === "true";

// { sprints: [{ id, name, committedPoints, completedPoints, completedAt }], averageVelocity, averageOf }
export const getVelocity = async (projectId, { limit } = {}, signal) => {
  if (USE_SAMPLE) return VELOCITY_SAMPLE;
  const res = await api.get(`/projects/${projectId}/velocity`, { params: { limit }, signal });
  return res.data;
};
