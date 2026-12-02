// The velocity chart (R17, PMP-165, backend burndown-docs.md §4 and §7.3): pure helpers. The backend picks the
// sprints and computes the average; the frontend only shapes what it gets for the chart and words it.

// how many completed sprints the chart shows (the contract's default)
export const VELOCITY_LIMIT = 6;

// how many sprints the average uses at most (the capacity suggestion's rule, sprints-docs §3)
export const AVERAGE_WINDOW = 3;

export const EMPTY_VELOCITY_TEXT = "Velocity appears after the first completed sprint.";

// the chart's rows, in the order the backend sends them (oldest left). A sprint without points (a Jira import)
// is never sent, but a missing value is still drawn as 0 rather than breaking the chart
export const velocityRows = (velocity) =>
  (velocity?.sprints ?? []).map((sprint) => ({
    id: sprint.id,
    name: sprint.name,
    committed: sprint.committedPoints ?? 0,
    completed: sprint.completedPoints ?? 0,
    completedAt: sprint.completedAt ?? null,
  }));

// nothing to draw yet: no completed sprint with points
export const hasVelocity = (velocity) => velocityRows(velocity).length > 0;

// whole numbers stay whole, an average like 29.666… shows as 29.7
export const formatPoints = (value) => {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const rounded = Math.round(Number(value) * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
};

export const pointsText = (value) => `${formatPoints(value)} ${Number(value) === 1 ? "pt" : "pts"}`;

// the average line's label: "Average (last 3): 30", "Average (last sprint): 28"; null without an average
export const averageLabel = ({ averageVelocity, averageOf } = {}) => {
  if (averageVelocity == null) return null;
  const which = averageOf === 1 ? "last sprint" : `last ${averageOf ?? AVERAGE_WINDOW}`;
  return `Average (${which}): ${formatPoints(averageVelocity)}`;
};

// how much of the commitment was done, for the tooltip: "93%"; null when nothing was committed
export const completionRate = ({ committed, completed }) =>
  committed > 0 ? `${Math.round((completed / committed) * 100)}%` : null;

const closedFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// "Closed 13 Nov 2026" from completedAt (UTC, like every sprint date); "" without one
export const closedText = (completedAt) => {
  const time = Date.parse(completedAt);
  return Number.isNaN(time) ? "" : `Closed ${closedFormat.format(new Date(time))}`;
};

// a y-axis top a little above the tallest bar and the average line, so neither touches the frame
export const velocityAxisMax = (rows, averageVelocity = null) => {
  const highest = Math.max(0, averageVelocity ?? 0, ...rows.flatMap((row) => [row.committed, row.completed]));
  if (highest === 0) return 10;
  const step = highest <= 20 ? 5 : 10;
  return Math.ceil((highest * 1.1) / step) * step;
};

// the line under the chart: how many sprints are shown and what the average is based on
export const velocityCaption = (velocity) => {
  const shown = velocityRows(velocity).length;
  if (shown === 0) return "";
  const sprints = `${shown} completed ${shown === 1 ? "sprint" : "sprints"}, oldest first`;
  const of = velocity.averageOf ?? 0;
  if (velocity.averageVelocity == null || of === 0) return `${sprints}.`;
  return `${sprints}. The average uses the last ${of === 1 ? "sprint" : `${of} sprints`}; sprint planning suggests capacity from the same number.`;
};
