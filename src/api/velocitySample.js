// the example from burndown-docs.md §4 (criterion 21: committed 30, 30, 34, completed 28, 30, 32, average 30);
// delete together with VITE_MOCK_VELOCITY
const VELOCITY_SAMPLE = {
  sprints: [
    { id: 38, name: "MOB Sprint 1", committedPoints: 30, completedPoints: 28, completedAt: "2026-10-16T14:02:11Z" },
    { id: 39, name: "MOB Sprint 2", committedPoints: 30, completedPoints: 30, completedAt: "2026-10-30T15:40:00Z" },
    { id: 41, name: "MOB Sprint 3", committedPoints: 34, completedPoints: 32, completedAt: "2026-11-13T16:20:45Z" },
  ],
  averageVelocity: 30.0,
  averageOf: 3,
};

export default VELOCITY_SAMPLE;
