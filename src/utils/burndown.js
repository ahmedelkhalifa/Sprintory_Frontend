import { sprintDateRange, sprintEndText } from "./sprintReport.js";

const STORAGE_KEY = "sprintory.burndownOptions";

export const UNIT_OPTIONS = [
  { value: "points", label: "Points" },
  { value: "tasks", label: "Tasks" },
];

export const DAY_OPTIONS = [
  { value: "working", label: "Working days" },
  { value: "calendar", label: "Calendar days" },
];

export const DEFAULT_OPTIONS = { unit: "points", days: "working" };

const pick = (options, value, fallback) =>
  options.some((option) => option.value === value) ? value : fallback;

// storage can be blocked or hold garbage, so every read falls back to the defaults
export const loadOptions = () => {
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY));
    return {
      unit: pick(UNIT_OPTIONS, saved?.unit, DEFAULT_OPTIONS.unit),
      days: pick(DAY_OPTIONS, saved?.days, DEFAULT_OPTIONS.days),
    };
  } catch {
    return DEFAULT_OPTIONS;
  }
};

export const saveOptions = (options) => {
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // the choice then lasts until the page is left
  }
};

// what a link asks for (`?unit=&days=`, e.g. the health card's "Behind" row) wins over the saved choice, so the page
// opens on the same count the link was made from; an unknown or missing value keeps the saved one
export const linkedOptions = (params, saved) => ({
  unit: pick(UNIT_OPTIONS, params.get("unit"), saved.unit),
  days: pick(DAY_OPTIONS, params.get("days"), saved.days),
});

const completedTime = (sprint) => Date.parse(sprint.completedAt) || 0;

// the active sprint first, then ended ones, latest first; planned ones are never offered
export const startedSprints = (current, history) => [
  ...current.filter((sprint) => sprint.status === "ACTIVE"),
  ...history
    .filter((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED")
    .sort((a, b) => completedTime(b) - completedTime(a)),
];

// index is the x value: the Start point and the first day share a date
export const chartRows = ({ dates, ideal, actual, scopeChanges }) =>
  dates.map((date, index) => ({
    index,
    date,
    ideal: ideal[index],
    actual: actual[index],
    scopeChange: scopeChanges[index],
  }));

export const isWeekend = (date) => {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
};

// a day's value is its end, so day i covers the stretch from i - 1 to i
export const weekendBands = (dates) =>
  dates.flatMap((date, index) => (index > 0 && isWeekend(date) ? [{ from: index - 1, to: index }] : []));

export const todayIndex = (dates, today) => {
  const index = dates.lastIndexOf(today);
  return index > 0 ? index : null;
};

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export const dayLabel = (dates, index) => {
  if (index === 0) return "Start";
  return dates[index] ? dayFormat.format(new Date(`${dates[index]}T00:00:00Z`)) : "";
};

export const formatAmount = (value) => (value == null ? "—" : String(Math.round(value * 100) / 100));

export const signed = (value) => `${value > 0 ? "+" : "−"}${formatAmount(Math.abs(value))}`;

// null when there is nothing to say
export const scopeChangeText = (change, unit) => {
  if (!change) return null;
  const one = Math.abs(change) === 1;
  const word = unit === "TASKS" ? (one ? "task" : "tasks") : one ? "pt" : "pts";
  return `${signed(change)} ${word}`;
};

const unitWord = (value, unit) =>
  unit === "TASKS" ? (value === 1 ? "task" : "tasks") : value === 1 ? "pt" : "pts";

// the summary's big number and its words: "27 pts left", "7 pts left at the end" once the sprint has ended
export const remainingText = ({ summary, unit, sprintStatus }) => {
  const { remaining, currentScope } = summary;
  if (remaining === 0 && currentScope > 0) return { value: "", text: "All work done" };
  const ended = sprintStatus !== "ACTIVE";
  return { value: formatAmount(remaining), text: `${unitWord(remaining, unit)} left${ended ? " at the end" : ""}` };
};

// what the status is measured against: the ideal line's value for today; "" when today isn't on it, the sprint has
// ended or it has no ideal line (imported from Jira)
export const idealTodayText = ({ dates, ideal, today, unit, sprintStatus }) => {
  const index = sprintStatus === "ACTIVE" ? todayIndex(dates, today) : null;
  const value = index == null ? null : ideal[index];
  return value == null ? "" : `${formatAmount(value)} ${unitWord(value, unit)} should be left by today`;
};

// "11 of 38 pts done · 35 committed at the start, +3 since"
export const scopeText = ({ summary, unit }) => {
  const { committed, currentScope, scopeChange, done } = summary;
  const parts = [`${formatAmount(done)} of ${formatAmount(currentScope)} ${unitWord(currentScope, unit)} done`];
  if (committed != null) {
    parts.push(`${formatAmount(committed)} committed at the start${scopeChange ? `, ${signed(scopeChange)} since` : ""}`);
  }
  return parts.join(" · ");
};

// under the title: the sprint's dates, then the time left or how it ended; `burndown` (null while it loads) has the
// server's today and, when only working days count, how many of those are left
export const sprintFactsText = (sprint, burndown) => {
  const workingLeft = burndown?.sprintStatus === "ACTIVE" && burndown.days === "WORKING" ? burndown.summary.daysLeft : 0;
  return [
    sprintDateRange(sprint.startDate, sprint.endDate),
    workingLeft > 0
      ? `${workingLeft} working ${workingLeft === 1 ? "day" : "days"} left`
      : sprintEndText({ ...sprint, endedOn: sprint.completedAt?.slice(0, 10) }, burndown?.today),
  ]
    .filter(Boolean)
    .join(" · ");
};

export const unestimatedText = (count) =>
  count === 1
    ? "1 task has no estimate and is not counted"
    : `${count} tasks have no estimate and are not counted`;
