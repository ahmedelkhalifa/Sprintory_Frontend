import { doneColumnIds } from "./board.js";
import { formatDate } from "./format.js";
import { columnCategory, statusFill, taskStage } from "./task.js";

// highest first; a task without a priority counts as MEDIUM (the backend's default)
export const PRIORITY_ORDER = ["HIGHEST", "HIGH", "MEDIUM", "LOW", "LOWEST"];

const priorityRank = (priority) => {
  const index = PRIORITY_ORDER.indexOf(priority);
  return index === -1 ? PRIORITY_ORDER.indexOf("MEDIUM") : index;
};

// one project's share of "Assigned to me": its tasks that aren't in a done column, each with its project, its stage
// and how full its status circle is (StatusIcon)
export const openAssigned = (project, columns, tasks) => {
  const done = doneColumnIds(columns);
  return tasks
    .filter((task) => !done.has(task.statusId))
    .map((task) => ({
      task,
      project,
      stage: taskStage(task.statusId, columns),
      fill: statusFill(task.statusId, columns),
    }));
};

// most urgent first, then the most recently changed (ISO dates compare as text)
export const sortMyWork = (items) =>
  [...items].sort(
    (a, b) =>
      priorityRank(a.task.priority) - priorityRank(b.task.priority) ||
      (b.task.updatedAt ?? "").localeCompare(a.task.updatedAt ?? "") ||
      a.task.id - b.task.id,
  );

const DAY_MS = 86400000;
const utcDay = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const todayUtc = (today) => Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

// days from today to a task's due day: 0 today, negative once it's late; null without a due date
export const daysToDue = (dueDate, today = new Date()) =>
  dueDate ? Math.round((utcDay(dueDate) - todayUtc(today)) / DAY_MS) : null;

// a due day in a list: "2 days late", "Today", "Tomorrow", a date without this year's year; "" without one
export const dueText = (dueDate, today = new Date()) => {
  const days = daysToDue(dueDate, today);
  if (days === null) return "";
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return formatDate(dueDate).replace(`, ${today.getFullYear()}`, "");
};

// how far ahead a due date counts as soon
const SOON_DAYS = 7;
const isDueSoon = (task, today) => {
  const days = daysToDue(task.dueDate, today);
  return days !== null && days <= SOON_DAYS;
};

/**
 * "Assigned to me" in the order to look at it: late or due within a week (the earliest first), then what's in
 * progress, then the rest, both as sorted by sortMyWork. [{ id, label, items }], only the groups with tasks.
 */
export const workGroups = (items, today = new Date()) => {
  const soon = items.filter(({ task }) => isDueSoon(task, today));
  const rest = items.filter(({ task }) => !isDueSoon(task, today));
  return [
    { id: "soon", label: "Due soon", items: [...soon].sort((a, b) => a.task.dueDate.localeCompare(b.task.dueDate)) },
    { id: "progress", label: "In progress", items: rest.filter((item) => item.stage === "IN_PROGRESS") },
    { id: "todo", label: "To do", items: rest.filter((item) => item.stage !== "IN_PROGRESS") },
  ].filter((group) => group.items.length > 0);
};

// the first `count` tasks of the groups, for the list that starts short
export const firstOfGroups = (groups, count) => {
  let left = count;
  return groups
    .map((group) => {
      const items = group.items.slice(0, left);
      left -= items.length;
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
};

// the line under the home page's title: ["9 tasks assigned to you", "1 late", "2 due soon", "1 blocked"], leaving out the zeros
export const workFacts = (items, today = new Date()) => {
  if (items.length === 0) return ["Nothing assigned to you"];
  const late = items.filter(({ task }) => (daysToDue(task.dueDate, today) ?? 0) < 0).length;
  const soon = items.filter(({ task }) => isDueSoon(task, today)).length - late;
  const blocked = items.filter(({ task }) => task.blocked).length;
  return [
    `${items.length} ${items.length === 1 ? "task" : "tasks"} assigned to you`,
    late > 0 && `${late} late`,
    soon > 0 && `${soon} due soon`,
    blocked > 0 && `${blocked} blocked`,
  ].filter(Boolean);
};

/**
 * A sprint's days for the day-strip, from its start and end date ("2026-11-03"), both counted:
 * { total, current, overdue } where `current` is today's 0-based day (-1 before the start, `total` once it's past)
 * and `overdue` the days past the end date (0 while it runs). null without both dates.
 */
export const sprintDays = (sprint, today = new Date()) => {
  if (!sprint?.startDate || !sprint?.endDate) return null;
  const start = utcDay(sprint.startDate);
  const total = Math.max(1, Math.round((utcDay(sprint.endDate) - start) / DAY_MS) + 1);
  const offset = Math.round((todayUtc(today) - start) / DAY_MS);
  const current = Math.min(Math.max(offset, -1), total);
  return { total, current, overdue: Math.max(0, offset - total + 1) };
};

/**
 * A board at a glance, for the home page's project rows: its top-level tasks per stage (each column's `taskCount`
 * by category) and the names of the columns over their WIP limit.
 * { TODO, IN_PROGRESS, DONE, total, subtasks, overLimit: [names] }. The counts are project-wide (the backlog too),
 * top-level tasks only; `subtasks` is the subtasks in all columns.
 */
export const boardSummary = (columns = []) => {
  const summary = { TODO: 0, IN_PROGRESS: 0, DONE: 0, total: 0, subtasks: 0, overLimit: [] };
  for (const column of columns) {
    const count = column.taskCount ?? 0;
    summary[columnCategory(column, columns)] += count;
    summary.total += count;
    summary.subtasks += column.subtaskCount ?? 0;
    if (column.wipExceeded) summary.overLimit.push(column.name);
  }
  return summary;
};

// part of total as a whole percent; 0 of nothing is 0%
export const share = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

// a running sprint's points: { done, total } against what it committed to at the start (or what's in it now,
// for a sprint without a frozen commitment); null when nothing in it is estimated
export const sprintPoints = (sprint) => {
  const total = sprint?.committedPoints || sprint?.selectedPoints || 0;
  if (!total) return null;
  return { done: sprint.completedPoints ?? 0, total };
};

// A project's progress for its home page row, as the numbers and the bar (StageBar's `board`): the running sprint's
// points, else its tasks (no sprint, a Kanban project, or nothing estimated). null for a project without tasks
export const projectProgress = ({ board, sprint }) => {
  const points = sprintPoints(sprint);
  if (points) {
    // work added after the start can bring it past the commitment: the bar just stays full
    const todo = Math.max(0, points.total - points.done);
    return { ...points, unit: "pts", bar: { TODO: todo, IN_PROGRESS: 0, DONE: points.done, total: points.total } };
  }
  return board.total > 0 ? { done: board.DONE, total: board.total, unit: "tasks", bar: board } : null;
};

// the projects in the order their tasks come up in the caller's list (workGroups), so a short list keeps the ones that
// need the caller now; the ones without a task for them follow in their own order
export const projectsByWork = (projects, items, today = new Date()) => {
  const order = workGroups(items, today).flatMap((group) => group.items.map((item) => item.project.id));
  const rank = ({ project }) => {
    const index = order.indexOf(project.id);
    return index === -1 ? order.length : index;
  };
  return [...projects].sort((a, b) => rank(a) - rank(b));
};

// the home page's "Set up your workspace" steps, in order, from the workspace's totals
export const setupSteps = ({ projects = 0, members = 0, teams = 0, tasks = 0 }) => [
  { id: "project", label: "Create a project", done: projects > 0 },
  { id: "invite", label: "Invite people", done: members > 1 },
  { id: "team", label: "Create a team", done: teams > 0 },
  { id: "task", label: "Add the first task", done: tasks > 0 },
];

// "7 days left", "last day", "not started yet" or "2 days past the end date", after a sprint's name
export const sprintDaysText = (days) => {
  if (!days) return "";
  if (days.overdue > 0) return `${days.overdue} ${days.overdue === 1 ? "day" : "days"} past the end date`;
  if (days.current < 0) return "not started yet";
  const left = days.total - days.current;
  return left === 1 ? "last day" : `${left} days left`;
};
