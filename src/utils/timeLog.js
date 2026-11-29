import { formatDate, formatMinutes } from "./format.js";

// Time logging (backend time-logging-docs.md, PMP-49): a person logs work on a task or subtask as whole minutes on a
// calendar day, with an optional plain-text note. The API only takes minutes; people type a duration.

// one entry is 1 minute to 24 hours; the note at most 500 characters (backend §1.1)
export const TIME_ENTRY_MAX_MINUTES = 1440;
export const TIME_NOTE_MAX = 500;

const HOURS = String.raw`(\d+(?:\.\d+)?|\.\d+)\s*h`;
const MINUTES = String.raw`(\d+)\s*m`;
// "1h 30m", "1h30m", "2h", "1.5h", "90m" (and "1.5h 30m"); upper or lower case, any spacing
const DURATION = new RegExp(`^(?:${HOURS})?\\s*(?:${MINUTES})?$`);

/**
 * What someone typed as minutes (backend §3): "1h 30m" → 90, "90m" → 90, "2h" → 120, "1.5h" → 90.
 * null when it isn't written like that (a bare "90" too: hours or minutes?), NaN when it isn't a whole number of
 * minutes ("0.01h" is 0.6 of a minute): refused, never rounded. Zero and over 24h are the validation's to refuse.
 */
export const parseDuration = (text) => {
  const value = String(text ?? "").trim().toLowerCase();
  const match = value && DURATION.exec(value);
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;
  const total = Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
  const whole = Math.round(total);
  // 0.1h is 6.000000000000001 in floating point: only a real fraction counts
  return Math.abs(total - whole) < 1e-9 ? whole : NaN;
};

// today on the user's own calendar ("2026-11-28"): the work date's default and latest choice. Not toISOString,
// which is the UTC day and can be yesterday or tomorrow here
export const localIsoDate = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// the Log time window's fields: an entry being edited, or a new one on `today`
export const timeEntryValues = (entry, today) => ({
  duration: entry ? formatMinutes(entry.minutes) : "",
  workDate: entry?.workDate ?? today,
  note: entry?.note ?? "",
});

// the POST / PUT body: every field each time (PUT replaces them all; no note clears it)
export const timeEntryRequest = (values) => ({
  workDate: values.workDate,
  minutes: parseDuration(values.duration),
  note: values.note.trim() || null,
});

// a task's time summary as words: the total ("3h 30m") and, when its subtasks have time, where it comes from
export const timeTotals = (summary) => ({
  total: formatMinutes(summary?.totalMinutes ?? 0),
  breakdown:
    summary?.subtasksMinutes > 0
      ? `Own ${formatMinutes(summary.ownMinutes)} · subtasks ${formatMinutes(summary.subtasksMinutes)}`
      : "",
});

// one entry as a short line, for the delete question: "1h 30m on Nov 28, 2026"
export const timeEntryLabel = (entry) => `${formatMinutes(entry.minutes)} on ${formatDate(entry.workDate)}`;

// a history value from the backend, "1h 30m on 2026-11-28 (note changed)", with the date as the app shows dates
export const timeHistoryValue = (value) =>
  value == null ? "" : String(value).replace(/\d{4}-\d{2}-\d{2}/g, (iso) => formatDate(iso) || iso);
