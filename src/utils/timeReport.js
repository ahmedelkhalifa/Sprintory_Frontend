import { localIsoDate } from "./timeLog.js";

// Time reports (backend time-reporting-docs, PMP-50): pure helpers for the Time page and a task's "All entries".

// the default period: the last 14 calendar days, today included (docs §2)
export const DEFAULT_RANGE_DAYS = 14;
// the report's page size (the backend allows 1-50)
export const TIME_REPORT_PAGE_SIZE = 50;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// a real calendar day written "YYYY-MM-DD" ("2026-02-30" isn't)
const isIsoDate = (value) => {
  const match = ISO_DATE.exec(value ?? "");
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

// "2026-11-30" + n days, on the calendar: UTC arithmetic, so a daylight-saving change never moves it
export const addDays = (iso, days) => {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

// { from, to } for the last 14 days ending on the user's own today. Always sent explicitly: the server's "today"
// can be another day than the user's
export const defaultTimeRange = (today = localIsoDate()) => ({ from: addDays(today, 1 - DEFAULT_RANGE_DAYS), to: today });

// "" when the period can be sent, otherwise the text to show (the backend answers 400 for the same cases)
export const validateTimeRange = ({ from, to }) => {
  if (!isIsoDate(from) || !isIsoDate(to)) return "Choose both dates.";
  if (from > to) return "The start date can't be after the end date.";
  return "";
};

// the query of GET /projects/{id}/time-entries: blank filters are left out, so the backend applies none
export const timeReportParams = ({ from, to, q, sprintId, milestoneId, userId, page = 0, size = TIME_REPORT_PAGE_SIZE }) => ({
  ...(userId != null && userId !== "" && { userId }),
  ...(q?.trim() && { q: q.trim() }),
  ...(sprintId && { sprintId }),
  ...(milestoneId && { milestoneId }),
  from,
  to,
  page,
  size,
});

// are any filters beyond the date range on? (for the empty message and "Clear filters")
export const hasTimeFilters = ({ q, sprintId, milestoneId }) => Boolean(q?.trim() || sprintId || milestoneId);

// the report found no entries at all (not just an empty last page)
export const isEmptyReport = (report) => (report?.entries?.totalElements ?? 0) === 0;

// the page asked for is past the end (entries were deleted meanwhile): the last page that exists, else null
export const lastPageIfPast = (report, page) => {
  const { content = [], totalElements = 0, totalPages = 0 } = report?.entries ?? {};
  return page > 0 && content.length === 0 && totalElements > 0 && totalPages > 0 ? totalPages - 1 : null;
};

/**
 * The loaded entry page as groups, by "task" or by "day". Every group of the report is there with its full total
 * (byTask / byDay cover all pages); `entries` is only what the current page holds of it, so a group can be empty
 * here or continue on another page (docs §6.3). An entry the totals don't list (they come from one snapshot, so this
 * is only a safeguard) gets a group of its own at the end instead of vanishing.
 */
export const groupTimeEntries = (report, mode) => {
  const entries = report?.entries?.content ?? [];
  const byTask = mode === "task";
  const keyOf = (entry) => (byTask ? entry.taskId : entry.workDate);
  const groups = (byTask ? report?.byTask : report?.byDay) ?? [];

  const result = groups.map((group) => ({
    key: String(byTask ? group.taskId : group.workDate),
    taskId: byTask ? group.taskId : null,
    taskKey: byTask ? group.taskKey : null,
    taskTitle: byTask ? group.taskTitle : null,
    workDate: byTask ? null : group.workDate,
    totalMinutes: group.totalMinutes,
    entries: [],
  }));
  const index = new Map(result.map((group) => [group.key, group]));

  for (const entry of entries) {
    const key = String(keyOf(entry));
    let group = index.get(key);
    if (!group) {
      group = {
        key,
        taskId: byTask ? entry.taskId : null,
        taskKey: byTask ? entry.taskKey : null,
        taskTitle: byTask ? entry.taskTitle : null,
        workDate: byTask ? null : entry.workDate,
        totalMinutes: null,
        entries: [],
      };
      index.set(key, group);
      result.push(group);
    }
    group.entries.push(entry);
  }
  return result;
};

// the person selector's options: everyone with time in the period, plus the chosen person even when the filters
// leave them without entries (otherwise the selector would lose them and show an empty box)
export const userOptions = (byUser = [], selected = null) => {
  const options = byUser.map(({ user }) => ({ id: user.id, name: user.name }));
  if (selected && !options.some((option) => option.id === selected.id)) options.push({ id: selected.id, name: selected.name });
  return options;
};

// the caller's own entry: the only kind that can be changed
export const isOwnEntry = (entry, userId) => userId != null && entry?.user?.id === userId;

// a report entry as the task object the Log time window and the delete call take. The report doesn't say which
// task is the parent, so a subtask's parent panel is not told (it reloads when opened again or on focus)
export const entryTask = (entry) => ({ id: entry.taskId, key: entry.taskKey, title: entry.taskTitle, parentTaskId: null });

// "1 entry" / "12 entries"
export const entryCountLabel = (count) => `${count} ${count === 1 ? "entry" : "entries"}`;
