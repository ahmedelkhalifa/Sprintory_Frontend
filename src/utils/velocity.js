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

// a caption letter's width on average, and the free space kept between two names
const LETTER_WIDTH = 6.5;
const NAME_GAP = 6;

// the room for the sprint names under the bars: the width each one has and how many lines it may take (three when the
// longest doesn't fit on one, e.g. six sprints on a phone); `plotWidth` is the bars' area, 0 until it's measured
export const nameLayout = (rows, plotWidth) => {
  const width = rows.length && plotWidth > 0 ? Math.floor(plotWidth / rows.length) - NAME_GAP : null;
  const longest = Math.max(0, ...rows.map((row) => row.name.length));
  return { width, lines: width !== null && longest * LETTER_WIDTH > width ? 3 : 1 };
};

// a y-axis top a little above the tallest bar and the average line, so neither touches the frame
export const velocityAxisMax = (rows, averageVelocity = null) => {
  const highest = Math.max(0, averageVelocity ?? 0, ...rows.flatMap((row) => [row.committed, row.completed]));
  if (highest === 0) return 10;
  const step = highest <= 20 ? 5 : 10;
  return Math.ceil((highest * 1.1) / step) * step;
};

// under the title, which sprints the report is about: "Last 3 completed sprints, in story points"; "" without any
export const velocityScopeText = (velocity) => {
  const shown = velocityRows(velocity).length;
  if (shown === 0) return "";
  return `${shown === 1 ? "Last completed sprint" : `Last ${shown} completed sprints`}, in story points`;
};

// the summary's big number and its words: "21 pts per sprint on average", with how many sprints it covers when the
// chart shows more; null without an average
export const averageSummary = (velocity) => {
  const value = velocity?.averageVelocity;
  if (value == null) return null;
  const shown = velocityRows(velocity).length;
  const of = velocity.averageOf ?? AVERAGE_WINDOW;
  const unit = Number(value) === 1 ? "pt" : "pts";
  if (shown === 1) return { value: formatPoints(value), text: `${unit} in one sprint so far` };
  return { value: formatPoints(value), text: `${unit} per sprint on average${of < shown ? `, over the last ${of}` : ""}` };
};

// the latest sprint against its commitment: "SP Sprint 3: 18 of 27 pts done"; "" without one
export const lastSprintText = (velocity) => {
  const last = velocityRows(velocity).at(-1);
  return last ? `${last.name}: ${formatPoints(last.completed)} of ${pointsText(last.committed)} done` : "";
};

// the line under the chart: what the average is for; "" without one
export const velocityCaption = (velocity) =>
  velocity?.averageVelocity == null ? "" : "Sprint planning suggests this average as the capacity.";
