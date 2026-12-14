// Workload (PMP-53, backend workload-docs.md): pure helpers for the Workload page and the Team capacity card's
// workload lines. The backend works out every total, level, peak day and warning; these only word and place them.
import { PERMISSIONS } from "../constants/projects.js";
import { can, projectPath } from "./project.js";
import { addDays } from "./timeReport.js";
import { allocationDate, allocationPeriod } from "./allocation.js";

export const WORKLOAD_GRANULARITIES = ["week", "day"];
export const DEFAULT_WORKLOAD_GRANULARITY = "week";
// the only thing the page remembers (§4): Weekly or Daily, in this browser
export const WORKLOAD_GRANULARITY_KEY = "workloadGranularity";

// our own words for the refusals the page shows in its place
export const WORKLOAD_ERROR_MESSAGES = {
  ACCESS_DENIED: "Viewers don't see workload in this project.",
  RESOURCE_NOT_FOUND: "Workload is for the project's members only.",
};

// a saved value we can trust, else Weekly
export const workloadGranularityOf = (value) =>
  WORKLOAD_GRANULARITIES.includes(value) ? value : DEFAULT_WORKLOAD_GRANULARITY;

// the page and the card's workload lines are for project members whose role holds ALLOCATION_VIEW_OWN (every role
// but Viewer; the VIEW_ALL roles hold it too). A workspace admin outside the project has ALLOCATION_MANAGE but not
// this, and the backend answers them 404: workload is stricter than allocations (§6)
export const canSeeWorkload = (project) => can(project, PERMISSIONS.ALLOCATION_VIEW_OWN);

// the Workload page (not a tab): …/projects/15/workload
export const workloadPath = (workspace, project) => `${projectPath(workspace, project)}/workload`;

// a link from the Workload page to someone's allocations (rebalancing) carries this router state, so the
// Allocations page offers "Back to Workload" instead of "Back to Overview"
export const FROM_WORKLOAD = { from: "workload" };
export const isFromWorkload = (state) => state?.from === FROM_WORKLOAD.from;

// the query: no dates means the server's default range starting today (also what Today does)
export const workloadParams = (granularity, range = null) => ({
  granularity,
  ...(range?.from && range?.to && { from: range.from, to: range.to }),
});

// ---- the date range ----

const DAY_MS = 24 * 60 * 60 * 1000;
const utcDay = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

// how many calendar days from `from` to `to`, both included (2027-01-18 → 2027-01-24 is 7)
export const rangeDays = ({ from, to }) => Math.round((utcDay(to) - utcDay(from)) / DAY_MS) + 1;

// the visible range moved by its own length: -1 earlier, +1 later (§4). Weekly ranges start on a Monday and are
// whole weeks, so they stay Monday to Sunday
export const shiftWorkloadRange = ({ from, to }, direction) => {
  const days = rangeDays({ from, to }) * direction;
  return { from: addDays(from, days), to: addDays(to, days) };
};

// "18 Jan – 14 Mar 2027", the header's period
export const workloadRangeLabel = (data) => (data?.from ? allocationPeriod({ startDate: data.from, endDate: data.to }) : "");

// ---- levels (the server sends them; the same four on the table and the card) ----

// `tone` colors the number, `bar` the bars and dots (none at 0, green up to 80%)
export const WORKLOAD_LEVELS = {
  NOT_ALLOCATED: { label: "Not allocated", tone: "text.disabled", bar: null },
  NORMAL: { label: "", tone: "text.primary", bar: "success.main" },
  NEAR_FULL: { label: "Near full", tone: "warning.main", bar: "warning.main" },
  OVERALLOCATED: { label: "Overallocated", tone: "error.main", bar: "error.main" },
};

export const workloadLevel = (level) => WORKLOAD_LEVELS[level] ?? WORKLOAD_LEVELS.NORMAL;

// NEAR_FULL and OVERALLOCATED get a label and an icon as well as their color
export const isWorkloadAlert = (level) => level === "NEAR_FULL" || level === "OVERALLOCATED";

// ---- columns and cells ----

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const asDate = (iso) => new Date(`${iso}T00:00:00Z`);

// "18 Jan" (dates are calendar days, read in UTC so a time zone never moves them)
export const workloadDay = (iso) => shortDay.format(asDate(iso));

const dayNumber = (iso) => String(Number(iso.slice(8)));

// "18 – 24 Jan", "28 Dec – 3 Jan", "24 Jan" for one day
const shortSpan = ({ start, end }) => {
  if (start === end) return workloadDay(start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${sameMonth ? dayNumber(start) : workloadDay(start)} – ${workloadDay(end)}`;
};

// a column's heading: weekly "18 – 24 Jan"; daily "18" with its weekday and month. `full` is the whole date in words
export const workloadColumnLabel = (bucket, granularity) => {
  const span = shortSpan(bucket);
  if (granularity !== "day") return { title: span, full: span };
  const name = weekday.format(asDate(bucket.start));
  return { title: dayNumber(bucket.start), weekday: name, month: span.split(" ")[1], full: `${name} ${span}` };
};

// the column holding the server's today
export const isCurrentBucket = (bucket, today) => Boolean(today && bucket.start <= today && today <= bucket.end);

// a Saturday or Sunday (daily columns are shaded)
export const isWeekend = (iso) => [0, 6].includes(asDate(iso).getUTCDay());

// a Monday (Daily draws a line before it)
export const startsWeek = (iso) => asDate(iso).getUTCDay() === 1;

// nothing in the whole range
export const isWorkloadEmpty = (person) => person.buckets.every((bucket) => bucket.total === 0);

// that person's row: "Nothing planned in these 8 weeks"
export const nothingPlannedText = (granularity, count) => {
  const unit = granularity === "day" ? "day" : "week";
  return count === 1 ? `Nothing planned this ${unit}` : `Nothing planned in these ${count} ${unit}s`;
};

// the row as runs of columns: buckets in a row with the very same numbers become one run, drawn as one bar across
// them (or as one gap at 0%). { index, count, bucket, start, end }
export const workloadRuns = (buckets = []) => {
  const same = (a, b) =>
    a.level === b.level &&
    a.total === b.total &&
    a.thisProject === b.thisProject &&
    a.otherProjects === b.otherProjects;
  const runs = [];
  buckets.forEach((bucket, index) => {
    const run = runs[runs.length - 1];
    if (run && same(run.bucket, bucket)) {
      run.count += 1;
      run.end = bucket.end;
    } else {
      runs.push({ index, count: 1, bucket, start: bucket.start, end: bucket.end });
    }
  });
  return runs;
};

// a run's tooltip: one bucket as bucketTooltipLines; several: the whole period, the level and the (shared) split
export const runTooltipLines = (run, granularity) => {
  if (run.count === 1) return bucketTooltipLines(run.bucket, granularity);
  return [
    allocationPeriod({ startDate: run.start, endDate: run.end }),
    workloadLevel(run.bucket.level).label,
    workloadSplit(run.bucket),
  ].filter(Boolean);
};

// dates in a row become one stretch: ["2027-01-21", "2027-01-22", "2027-01-24"] → "21 Jan – 22 Jan, 24 Jan"
export const dayList = (dates = []) => {
  const runs = [];
  for (const date of dates) {
    const run = runs[runs.length - 1];
    if (run && addDays(run.to, 1) === date) run.to = date;
    else runs.push({ from: date, to: date });
  }
  return runs.map(({ from, to }) => (from === to ? workloadDay(from) : `${workloadDay(from)} – ${workloadDay(to)}`)).join(", ");
};

// "This project 60% + other projects 50% = 110%" (other projects are never named, §2)
export const workloadSplit = (bucket) =>
  `This project ${bucket.thisProject}% + other projects ${bucket.otherProjects}% = ${bucket.total}%`;

// the split on a bar, when it has one: "60% here, 50% elsewhere"; "" when it's all in this project
export const workloadShare = ({ thisProject, otherProjects }) => {
  if (!otherProjects) return "";
  return thisProject ? `${thisProject}% here, ${otherProjects}% elsewhere` : "all elsewhere";
};

// a weekly cell's highest day. A week's number is its highest day, not a sum or an average; when several days tie,
// the split is the first one's (§2), so the tooltip says so
export const peakDayText = (bucket) => {
  const dates = bucket.peakDates ?? [];
  if (dates.length === 0) return "";
  if (dates.length === 1) return `Highest day: ${weekday.format(asDate(dates[0]))} ${workloadDay(dates[0])}`;
  return `Highest on ${dates.length} days (${dayList(dates)}); the split is from ${workloadDay(dates[0])}`;
};

// the cell's tooltip, one line each: the period, the level, the split and (weekly) the highest day
export const bucketTooltipLines = (bucket, granularity) => {
  const period =
    granularity === "day"
      ? `${weekday.format(asDate(bucket.start))} ${allocationDate(bucket.start)}`
      : allocationPeriod({ startDate: bucket.start, endDate: bucket.end });
  if (bucket.level === "NOT_ALLOCATED") return [period, "Not allocated"];
  return [
    period,
    workloadLevel(bucket.level).label,
    workloadSplit(bucket),
    granularity === "day" ? "" : peakDayText(bucket),
  ].filter(Boolean);
};

// "7 open tasks" (now, whatever the range: context only, §1)
export const openTasksText = (count) => {
  if (!count) return "No open tasks";
  return `${count} open ${count === 1 ? "task" : "tasks"}`;
};

// ---- warnings ----

// "Over 100% from 21 Jan to 24 Jan 2027, at most 110%" (one day: "on 21 Jan 2027"); the name comes from `people`
export const workloadWarningText = (warning) => {
  const when =
    warning.from === warning.to
      ? `on ${allocationDate(warning.from)}`
      : `from ${workloadDay(warning.from)} to ${allocationDate(warning.to)}`;
  return `Over 100% ${when}, at most ${warning.peak}%`;
};

// the warnings with each person's name (a warning only has the id). Someone not in `people` is left out
export const namedWarnings = (data) => {
  const names = new Map((data?.people ?? []).map((person) => [person.userId, person.name]));
  return (data?.warnings ?? [])
    .filter((warning) => names.has(warning.userId))
    .map((warning) => ({ ...warning, name: names.get(warning.userId), text: workloadWarningText(warning) }));
};

// ---- the Team capacity card's workload lines (§3) ----

// null when the summary has no workload part (no access, or an older backend). ALL: the overallocated count (a
// line only when above 0) and up to three people; OWN: the caller's highest day in the next eight weeks
export const workloadCardText = (summary) => {
  if (summary?.workloadScope === "ALL") {
    const count = summary.overallocatedCount ?? 0;
    return {
      scope: "ALL",
      link: "Workload",
      warning: count > 0 ? `${count} ${count === 1 ? "person is" : "people are"} overallocated in the next 8 weeks` : "",
      top: summary.topLoadedThisWeek ?? [],
    };
  }
  if (summary?.workloadScope === "OWN") {
    const peak = summary.myPeakNext8Weeks ?? { total: 0, level: "NOT_ALLOCATED" };
    return { scope: "OWN", link: "My workload", peak };
  }
  return null;
};
