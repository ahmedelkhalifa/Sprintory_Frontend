// readable date for tables and lists: "2026-03-09" -> "Mar 9, 2026"
export const formatDate = (date) => {
  if (!date) return "";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";

  // a date-only string ("2026-03-09") is parsed as UTC midnight, so show it in UTC
  // or it can appear as the previous day in timezones behind UTC
  const isDateOnly = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(isDateOnly && { timeZone: "UTC" }),
  });
};

// a period: "Nov 24 – Dec 8, 2026" (the year once when both days are in it), else "Dec 28, 2026 – Jan 11, 2027";
// "" when a day is missing
export const formatDateRange = (start, end) => {
  const from = formatDate(start);
  const to = formatDate(end);
  if (!from || !to) return "";
  const sameYear = from.slice(-4) === to.slice(-4);
  return `${sameYear ? from.slice(0, -6) : from} – ${to}`;
};

// a day without this year's number: "Dec 6", but "Dec 6, 2025" for another year
export const shortDate = (date, now = new Date()) => {
  const full = formatDate(date);
  const thisYear = `, ${now.getFullYear()}`;
  return full.endsWith(thisYear) ? full.slice(0, -thisYear.length) : full;
};

// minutes the way people read them: 90 → "1h 30m", 45 → "45m", 120 → "2h", 0 → "0m"; "" for none
export const formatMinutes = (minutes) => {
  if (minutes == null || minutes === "") return "";
  const total = Math.round(Number(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

const UNITS = [
  [60 * 60 * 24, "day"],
  [60 * 60, "hour"],
  [60, "minute"],
];

const LONG_UNITS = [
  [60 * 60 * 24 * 365, "year"],
  [60 * 60 * 24 * 30, "month"],
  [60 * 60 * 24 * 7, "week"],
  ...UNITS,
];

// how long ago, however long, like Jira's "Created 2 months ago" on a task: "4 hours ago", "1 year ago"
export const fromNow = (date, now = Date.now()) => {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return "";
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  for (const [size, name] of LONG_UNITS) {
    const count = Math.floor(seconds / size);
    if (count >= 1) return `${count} ${name}${count === 1 ? "" : "s"} ago`;
  }
  return "just now";
};

// how long ago something happened, for activity feeds: "2 hours ago"; older than a week -> the date
export const timeAgo = (date, now = Date.now()) => {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return "";
  const seconds = Math.max(0, Math.round((now - time) / 1000));
  if (seconds >= 60 * 60 * 24 * 7) return formatDate(date);
  for (const [size, name] of UNITS) {
    const count = Math.floor(seconds / size);
    if (count >= 1) return `${count} ${name}${count === 1 ? "" : "s"} ago`;
  }
  return "just now";
};
