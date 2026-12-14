// The project Timeline (PMP-48, backend docs/schedule-docs.md): pure helpers that turn GET /projects/{id}/schedule
// into what the chart draws. Dates are calendar days ("2026-11-10"), counted as whole UTC days so no time zone or
// daylight-saving change can move a bar. A bar runs from its start day to the END of its due day (the backend's
// inclusive finish), so a one-day task is one day wide.

const DAY_MS = 86400000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-11-10" -> whole days since 1970-01-01, and back
export const dayNumber = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / DAY_MS);
export const isoDay = (day) => new Date(day * DAY_MS).toISOString().slice(0, 10);

// 0 = Monday … 6 = Sunday (1970-01-01 was a Thursday)
export const weekday = (day) => (((day + 3) % 7) + 7) % 7;

const dateOf = (day) => new Date(day * DAY_MS);
const monthStart = (day) => {
  const date = dateOf(day);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / DAY_MS;
};
const nextMonthStart = (day) => {
  const date = dateOf(day);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / DAY_MS;
};

// the zoom levels: how many pixels one day gets. `pad` is the room left before the first and after the last bar,
// `minDays` how much the axis shows at least (a short schedule shouldn't end halfway across the screen)
export const ZOOMS = {
  day: { value: "day", label: "Day", dayWidth: 36, pad: 3, minDays: 42 },
  week: { value: "week", label: "Week", dayWidth: 14, pad: 7, minDays: 98 },
  month: { value: "month", label: "Month", dayWidth: 4, pad: 14, minDays: 365 },
};
export const DEFAULT_ZOOM = "week";
export const zoomOf = (value) => ZOOMS[value] ?? ZOOMS[DEFAULT_ZOOM];

// snaps the first day back to a Monday (day, week) or a month's first day (month), the last day forward to a Sunday
// or a month's last day, so the axis starts and ends on a label
const snap = (first, last, zoom) =>
  zoom === "month"
    ? { start: monthStart(first), end: nextMonthStart(last) - 1 }
    : { start: first - weekday(first), end: last + (6 - weekday(last)) };

/**
 * The days the chart shows: { start, end, days } (day numbers, both included). From the project's earliest start to
 * its latest due date (the backend's bounds cover the whole project, whatever the filters, so the axis doesn't jump
 * when a filter changes), widened to include today, padded, snapped to whole weeks or months and at least `minDays`
 * long. With nothing scheduled (null bounds) it is the time around today.
 */
export const timelineRange = ({ today, earliestStartDate, latestDueDate }, zoomValue) => {
  const zoom = zoomOf(zoomValue);
  const now = dayNumber(today);
  const first = Math.min(earliestStartDate ? dayNumber(earliestStartDate) : now, now) - zoom.pad;
  let last = Math.max(latestDueDate ? dayNumber(latestDueDate) : now, now) + zoom.pad;
  if (last - first + 1 < zoom.minDays) last = first + zoom.minDays - 1;
  const { start, end } = snap(first, last, zoom.value);
  return { start, end, days: end - start + 1 };
};

// where a day begins on the chart, in pixels from its left edge
export const dayX = (day, range, dayWidth) => (day - range.start) * dayWidth;

// a task's bar: from the start of its start day to the end of its due day
export const barBox = ({ startDate, dueDate }, range, dayWidth) => {
  const start = dayNumber(startDate);
  return { left: dayX(start, range, dayWidth), width: (dayNumber(dueDate) - start + 1) * dayWidth };
};

/**
 * The date header's two lines, in days (the chart turns them into pixels): `groups` on top, `units` below, each
 * { key, start, days, label } and cut to the range. Day zoom: months over day numbers (with `weekend`); week zoom:
 * months over weeks named by their Monday; month zoom: years over months.
 */
export const axisTicks = (range, zoomValue) => {
  const zoom = zoomOf(zoomValue).value;
  const clip = (start, next) => {
    const from = Math.max(start, range.start);
    return { start: from, days: Math.min(next, range.end + 1) - from };
  };

  const months = [];
  for (let day = monthStart(range.start); day <= range.end; day = nextMonthStart(day)) {
    const date = dateOf(day);
    const label = zoom === "month" ? MONTHS[date.getUTCMonth()] : `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
    months.push({ key: `m${day}`, ...clip(day, nextMonthStart(day)), label });
  }
  if (zoom === "month") {
    const years = [];
    for (const month of months) {
      const year = dateOf(month.start).getUTCFullYear();
      const last = years[years.length - 1];
      if (last?.label === String(year)) last.days += month.days;
      else years.push({ key: `y${year}`, start: month.start, days: month.days, label: String(year) });
    }
    return { groups: years, units: months };
  }

  const units = [];
  if (zoom === "day") {
    for (let day = range.start; day <= range.end; day += 1) {
      units.push({ key: `d${day}`, start: day, days: 1, label: String(dateOf(day).getUTCDate()), weekend: weekday(day) >= 5 });
    }
  } else {
    for (let day = range.start - weekday(range.start); day <= range.end; day += 7) {
      const date = dateOf(day);
      units.push({ key: `w${day}`, ...clip(day, day + 7), label: `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}` });
    }
  }
  return { groups: months, units };
};

/**
 * An arrow's path (SVG `d`) from the end of the blocker's bar (x1, y1) to the start of the blocked task's bar (x2, y2),
 * the rows' middles. With room between them: out, down (or up), across. When the blocked task starts before the
 * blocker ends (a conflict, or a tight fit): out, to the gap between the rows just above (or below) the blocked
 * task, back left, then in. The last part always runs right for `gap` pixels, so the arrowhead shows.
 */
export const arrowPath = ({ x1, y1, x2, y2 }, { rowHeight, gap = 8 }) => {
  if (x2 - x1 >= gap * 2) return `M ${x1} ${y1} H ${x1 + gap} V ${y2} H ${x2}`;
  const between = y2 > y1 ? y2 - rowHeight / 2 : y2 + rowHeight / 2;
  return `M ${x1} ${y1} H ${x1 + gap} V ${between} H ${x2 - gap} V ${y2} H ${x2}`;
};

/**
 * The response's conflicts, looked up by what they paint (backend schedule-docs §2): `tasks` and `milestones` map an
 * id to the messages of every conflict it is in (a dependency conflict names [blockerId, blockedId], a milestone one
 * its task), `dependencies` holds the ids of the arrows involved.
 */
export const conflictIndex = (conflicts = []) => {
  const tasks = new Map();
  const dependencies = new Set();
  const milestones = new Map();
  const add = (map, id, message) => {
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(message);
  };
  for (const conflict of conflicts) {
    for (const id of conflict.taskIds ?? []) add(tasks, id, conflict.message);
    if (conflict.dependencyId != null) dependencies.add(conflict.dependencyId);
    if (conflict.milestoneId != null) add(milestones, conflict.milestoneId, conflict.message);
  }
  return { tasks, dependencies, milestones };
};

// the row a conflict scrolls to (backend schedule-docs §2): the blocked task if it is on the chart, else the
// blocker; a milestone conflict's only task. null when none of them is shown (a filter hides them)
export const conflictTarget = (conflict, shownIds) => {
  const ids = conflict.taskIds ?? [];
  const order = conflict.type === "DEPENDENCY" ? [ids[1], ids[0]] : ids;
  return order.find((id) => id != null && shownIds.has(id)) ?? null;
};

/**
 * Everything the chart draws, computed once per response, zoom and row height: `rows` (the response's tasks in its
 * order, start date then id, each with `top` and its bar's `box`), `arrows` (only links whose two tasks are rows),
 * `milestones` with their `x`, the `today` line's x, and the size of the drawing.
 */
export const timelineLayout = (schedule, range, { dayWidth, rowHeight }) => {
  const conflicts = conflictIndex(schedule.conflicts);
  const rows = schedule.tasks.map((task, index) => ({
    task,
    index,
    top: index * rowHeight,
    box: barBox(task, range, dayWidth),
    conflicts: conflicts.tasks.get(task.id) ?? [],
  }));
  const byId = new Map(rows.map((row) => [row.task.id, row]));

  const arrows = [];
  for (const link of schedule.dependencies ?? []) {
    const from = byId.get(link.blockerId);
    const to = byId.get(link.blockedId);
    if (!from || !to) continue;
    const points = {
      x1: from.box.left + from.box.width,
      y1: from.top + rowHeight / 2,
      x2: to.box.left,
      y2: to.top + rowHeight / 2,
    };
    arrows.push({ id: link.id, d: arrowPath(points, { rowHeight }), conflict: conflicts.dependencies.has(link.id) });
  }

  // a diamond sits in the middle of its target day; `conflicts` are the messages of the tasks that end after it
  const milestones = (schedule.milestones ?? []).map((milestone) => ({
    ...milestone,
    x: dayX(dayNumber(milestone.targetDate), range, dayWidth) + dayWidth / 2,
    conflicts: conflicts.milestones.get(milestone.id) ?? [],
  }));

  return {
    rows,
    byId,
    arrows,
    milestones,
    todayX: dayX(dayNumber(schedule.today), range, dayWidth) + dayWidth / 2,
    width: range.days * dayWidth,
    height: rows.length * rowHeight,
  };
};

// a task's dates in a few characters: "Nov 9 – 11", "Nov 30 – Dec 4", "Dec 7" for one day (the year is on the axis)
export const shortDates = ({ startDate, dueDate }) => {
  const from = dateOf(dayNumber(startDate));
  const to = dateOf(dayNumber(dueDate));
  const first = `${MONTHS[from.getUTCMonth()]} ${from.getUTCDate()}`;
  if (startDate === dueDate) return first;
  const sameMonth = startDate.slice(0, 7) === dueDate.slice(0, 7);
  return `${first} – ${sameMonth ? "" : `${MONTHS[to.getUTCMonth()]} `}${to.getUTCDate()}`;
};

// which side of the view a row's bar is on when none of it (or only a sliver) shows: "left", "right", or null when
// it can be seen. `view` is the part of the chart on screen, { from, to } in pixels
const SLIVER = 12;
export const offscreenSide = ({ box }, view) => {
  if (box.left + box.width < view.from + SLIVER) return "left";
  return box.left > view.to - SLIVER ? "right" : null;
};

// the row the chart opens on, so it starts at the work of now instead of the oldest tasks: the first unfinished one
// whose bar is in the view, else the first finished one; null when no bar is
export const firstRowInView = (rows, view) => {
  const seen = rows.filter((row) => offscreenSide(row, view) === null);
  return seen.find((row) => row.task.statusCategory !== "DONE") ?? seen[0] ?? null;
};

// the chart's scroll position (its left edge, in pixels) when it opens: `now` in the middle of the `width`. When no bar
// is in that view (an ended or a future sprint), the bars nearest to it instead: the first future one at the left, or
// the last past one at the right, `margin` from the edge
export const openingLeft = (rows, now, { width, margin }) => {
  const left = Math.max(0, now - width / 2);
  if (rows.length === 0 || firstRowInView(rows, { from: left, to: left + width })) return left;
  const starts = rows.map((row) => row.box.left);
  const future = starts.filter((start) => start > left + width / 2);
  if (future.length > 0) return Math.max(0, Math.min(...future) - margin);
  return Math.max(0, Math.max(...rows.map((row) => row.box.left + row.box.width)) + margin - width);
};

// ----- filters (backend schedule-docs §2: every one that is set narrows the rows) -----

export const EMPTY_TIMELINE_FILTERS = {
  assigneeId: null,
  milestoneId: null,
  type: null,
  statusId: null,
  hideDone: false,
};

const PICKED = ["assigneeId", "milestoneId", "type", "statusId", "sprintId"];

// the query params: only the filters that are set, and the sprint being shown (`sprintId`, timelineSprint: not one of
// the filters); hideDone only when on
export const scheduleParams = (filters) => {
  const params = {};
  for (const name of PICKED) {
    if (filters[name] !== null && filters[name] !== undefined && filters[name] !== "") params[name] = filters[name];
  }
  if (filters.hideDone) params.hideDone = true;
  return params;
};

export const hasTimelineFilters = (filters) => Object.keys(scheduleParams(filters)).length > 0;

// the sprint selector's sprints: the running one, the planned ones (in the sprint list's order), then the ended ones
// (`ended` = the sprint history: completed and cancelled, in its order), each once. A task finished in a sprint keeps
// that sprint when it ends, so its bar can still be found by it
export const sprintFilterSprints = (current = [], ended = []) => {
  const byId = new Map();
  const active = current.filter((sprint) => sprint.status === "ACTIVE");
  const planned = current.filter((sprint) => sprint.status !== "ACTIVE");
  for (const sprint of [...active, ...planned, ...ended]) if (!byId.has(sprint.id)) byId.set(sprint.id, sprint);
  return [...byId.values()];
};

// the url's `?sprint=` for every sprint
export const ALL_SPRINTS = "all";

/**
 * The sprint the Timeline shows, as an id, or null for every sprint. `param` is the url's `?sprint=`: "all", a sprint's
 * id, or nothing for the default, the running sprint (every sprint when none runs). An id that isn't a sprint of the
 * project counts as nothing; `sprints` may still miss the ended ones while they load (`complete` false), and an id is
 * then taken as it is.
 */
export const timelineSprint = (param, sprints = [], complete = true) => {
  if (param === ALL_SPRINTS) return null;
  const id = /^\d+$/.test(param ?? "") ? Number(param) : null;
  if (id !== null && (!complete || sprints.some((sprint) => sprint.id === id))) return id;
  return sprints.find((sprint) => sprint.status === "ACTIVE")?.id ?? null;
};
