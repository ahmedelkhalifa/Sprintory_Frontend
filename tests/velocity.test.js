import test from "node:test";
import assert from "node:assert/strict";
import {
  averageLabel,
  closedText,
  completionRate,
  EMPTY_VELOCITY_TEXT,
  formatPoints,
  hasVelocity,
  pointsText,
  velocityAxisMax,
  velocityCaption,
  velocityRows,
} from "../src/utils/velocity.js";

// the example from burndown-docs.md §4 (criterion 21: committed 30, 30, 34, completed 28, 30, 32, average 30)
const VELOCITY_SAMPLE = {
  sprints: [
    { id: 38, name: "MOB Sprint 1", committedPoints: 30, completedPoints: 28, completedAt: "2026-10-16T14:02:11Z" },
    { id: 39, name: "MOB Sprint 2", committedPoints: 30, completedPoints: 30, completedAt: "2026-10-30T15:40:00Z" },
    { id: 41, name: "MOB Sprint 3", committedPoints: 34, completedPoints: 32, completedAt: "2026-11-13T16:20:45Z" },
  ],
  averageVelocity: 30.0,
  averageOf: 3,
};

test("velocityRows keeps the backend's order (oldest left) and both bars per sprint", () => {
  const rows = velocityRows(VELOCITY_SAMPLE);
  assert.deepEqual(
    rows.map((row) => [row.name, row.committed, row.completed]),
    [
      ["MOB Sprint 1", 30, 28],
      ["MOB Sprint 2", 30, 30],
      ["MOB Sprint 3", 34, 32],
    ],
  );
  assert.equal(hasVelocity(VELOCITY_SAMPLE), true);
});

test("no completed sprint: nothing to draw, and the empty text from the story", () => {
  const empty = { sprints: [], averageVelocity: null, averageOf: 0 };
  assert.deepEqual(velocityRows(empty), []);
  assert.equal(hasVelocity(empty), false);
  assert.equal(hasVelocity(null), false);
  assert.equal(averageLabel(empty), null);
  assert.equal(velocityCaption(empty), "");
  assert.equal(EMPTY_VELOCITY_TEXT, "Velocity appears after the first completed sprint.");
});

test("a missing value is drawn as 0 instead of breaking the chart", () => {
  const rows = velocityRows({ sprints: [{ id: 1, name: "S1", committedPoints: null, completedPoints: 5 }] });
  assert.deepEqual([rows[0].committed, rows[0].completed], [0, 5]);
});

test("averageLabel names how many sprints the average uses", () => {
  assert.equal(averageLabel(VELOCITY_SAMPLE), "Average (last 3): 30");
  assert.equal(averageLabel({ averageVelocity: 29, averageOf: 2 }), "Average (last 2): 29");
  assert.equal(averageLabel({ averageVelocity: 28, averageOf: 1 }), "Average (last sprint): 28");
  assert.equal(averageLabel({ averageVelocity: 89 / 3, averageOf: 3 }), "Average (last 3): 29.7");
});

test("formatPoints and pointsText", () => {
  assert.equal(formatPoints(30), "30");
  assert.equal(formatPoints(30.0), "30");
  assert.equal(formatPoints(29.666), "29.7");
  assert.equal(formatPoints(null), "—");
  assert.equal(pointsText(1), "1 pt");
  assert.equal(pointsText(0), "0 pts");
  assert.equal(pointsText(32), "32 pts");
});

test("completionRate is completed out of committed, none without a commitment", () => {
  assert.equal(completionRate({ committed: 30, completed: 28 }), "93%");
  assert.equal(completionRate({ committed: 34, completed: 34 }), "100%");
  assert.equal(completionRate({ committed: 0, completed: 0 }), null);
});

test("closedText reads completedAt as a UTC date", () => {
  assert.equal(closedText("2026-11-13T23:20:45Z"), "Closed 13 Nov 2026");
  assert.equal(closedText(null), "");
});

test("velocityAxisMax leaves room above the tallest bar and the average", () => {
  const rows = velocityRows(VELOCITY_SAMPLE);
  assert.equal(velocityAxisMax(rows, 30), 40);
  assert.equal(velocityAxisMax([{ committed: 8, completed: 5 }], 6), 10);
  assert.equal(velocityAxisMax([], null), 10);
  assert.ok(velocityAxisMax([{ committed: 100, completed: 120 }], 110) > 120);
});

test("velocityCaption says how many sprints show and what the average uses", () => {
  assert.equal(
    velocityCaption(VELOCITY_SAMPLE),
    "3 completed sprints, oldest first. The average uses the last 3 sprints; sprint planning suggests capacity from the same number.",
  );
  assert.equal(
    velocityCaption({ sprints: [{ id: 1, name: "S1", committedPoints: 10, completedPoints: 8 }], averageVelocity: 8, averageOf: 1 }),
    "1 completed sprint, oldest first. The average uses the last sprint; sprint planning suggests capacity from the same number.",
  );
});
