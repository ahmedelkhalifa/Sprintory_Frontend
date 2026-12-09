import { PERMISSIONS } from "../constants/projects.js";
import { RETRO_DESTINATION } from "../constants/retro.js";
import { shortDate } from "./format.js";
import { can, projectTabPath } from "./project.js";
import { docText, toDoc } from "./richText.js";
import { isSprintEnded } from "./sprint.js";
import { localIsoDate } from "./timeLog.js";
import { TASK_TITLE_MAX } from "./validation.js";

// Sprint retrospective helpers (PMP-148, backend retrospectives-docs.md). Pure, so they can be unit tested.

// ---------- getting there ----------

// a retro's own page, under the Sprints tab
export const retroPath = (workspace, project, retroId) => `${projectTabPath(workspace, project, "sprints")}/retros/${retroId}`;

/**
 * What an ended sprint offers: "open" (it has a retro, for everyone who can see the work), "create" (it has none and
 * the caller may make one) or null. `writable` is false in an archived workspace or a read-only project, where an
 * existing retro can still be read.
 */
export const retroEntry = (sprint, project, { writable = true } = {}) => {
  if (project?.template !== "SCRUM" || !isSprintEnded(sprint)) return null;
  if (sprint.retroId != null) return can(project, PERMISSIONS.VIEW_WORK) ? "open" : null;
  return writable && can(project, PERMISSIONS.RETRO_MANAGE) ? "create" : null;
};

// ---------- the header ----------

const RETRO_OUTCOMES = {
  YES: { label: "Goal achieved", tone: "success.main" },
  PARTIALLY: { label: "Goal partially achieved", tone: "warning.main" },
  NO: { label: "Goal not achieved", tone: "error.main" },
  CANCELLED: { label: "Sprint cancelled", tone: "text.secondary" },
};

// how the retro's sprint ended, for the header's chip: the Scrum Master's answer, or that it was cancelled;
// null when nothing was recorded (e.g. an imported sprint)
export const retroOutcome = (sprint) => {
  const value = sprint?.status === "CANCELLED" ? "CANCELLED" : sprint?.goalAchieved;
  return RETRO_OUTCOMES[value] ? { value, ...RETRO_OUTCOMES[value] } : null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-11-24" -> a whole day number to count with; NaN for no day
const dayNumber = (iso) => (iso ? Date.parse(`${iso}T00:00:00Z`) / DAY_MS : NaN);

const daysText = (count) => `${count} day${count === 1 ? "" : "s"}`;

/**
 * The header's bar: the sprint from its first day to its planned end, filled up to the day it really ended. Days are
 * calendar days with both ends counted (Nov 24 – Dec 8 is 15). `completedAt` is a moment, so it's turned into the
 * user's own day first. Returns { tone, label, fill (0–1), startLabel, endLabel }, or null without the three dates
 * (e.g. an imported sprint), which keeps the plain date range.
 */
export const sprintTimeline = (sprint, now = new Date()) => {
  const endedOn = sprint?.completedAt ? localIsoDate(new Date(sprint.completedAt)) : null;
  const start = dayNumber(sprint?.startDate);
  const end = dayNumber(sprint?.endDate);
  const ended = dayNumber(endedOn);
  if ([start, end, ended].some(Number.isNaN) || end < start) return null;

  const total = end - start + 1;
  // the sprint's day it ended on: day 1 at the earliest
  const day = Math.max(1, ended - start + 1);
  const early = day < total;
  const late = day - total;
  const cancelled = sprint.status === "CANCELLED";
  const when = shortDate(endedOn, now);

  let label;
  if (cancelled) label = `Cancelled on ${when} · ${late > 0 ? `${daysText(late)} late` : `day ${day} of ${total}`}`;
  else if (early) label = `Completed early on ${when} · day ${day} of ${total}`;
  else if (late > 0) label = `Completed on ${when} · ${daysText(late)} late`;
  else label = `Completed · ${daysText(total)}`;

  const endDate = shortDate(sprint.endDate, now);
  return {
    tone: cancelled ? "text.secondary" : "success.main",
    label,
    fill: Math.min(day, total) / total,
    startLabel: shortDate(sprint.startDate, now),
    // the dashed days were never reached, so their end was only the plan
    endLabel: early ? `Planned end ${endDate}` : endDate,
  };
};

// ---------- cards and votes ----------

const time = (item) => Date.parse(item.createdAt) || 0;
const oldestFirst = (a, b) => time(a) - time(b) || a.id - b.id;

// one column's cards, oldest first; `byVotes` puts the most votes first (ties: oldest first)
export const columnItems = (items = [], column, { byVotes = false } = {}) =>
  items
    .filter((item) => item.column === column)
    .sort((a, b) => (byVotes ? b.voteCount - a.voteCount : 0) || oldestFirst(a, b));

// the retro after a card was added (last) or edited (in its place)
export const replaceItem = (retro, item) => ({
  ...retro,
  items: retro.items.some((other) => other.id === item.id)
    ? retro.items.map((other) => (other.id === item.id ? item : other))
    : [...retro.items, item],
});

// the retro after a card was deleted, like the backend does it: the caller's vote on it comes back, and an action
// made from it stays without its card
export const removeItem = (retro, itemId) => {
  const item = retro.items.find((other) => other.id === itemId);
  if (!item) return retro;
  return {
    ...retro,
    items: retro.items.filter((other) => other.id !== itemId),
    votesLeft: item.votedByMe ? Math.min(retro.votesLeft + 1, retro.votesPerMember) : retro.votesLeft,
    actions: retro.actions.map((action) => (action.itemId === itemId ? { ...action, itemId: null } : action)),
  };
};

// "1 vote", "4 votes"
export const votesText = (count) => `${count} ${count === 1 ? "vote" : "votes"}`;

// may the caller click this card's vote button: their own vote can always be taken back, a new one needs a vote left
export const canToggleVote = (item, votesLeft) => item.votedByMe || votesLeft > 0;

// the retro after a vote call: the card's new state and the caller's remaining votes, from its answer
export const applyVote = (retro, { itemId, voteCount, votedByMe, votesLeft }) => ({
  ...retro,
  votesLeft,
  items: retro.items.map((item) => (item.id === itemId ? { ...item, voteCount, votedByMe } : item)),
});

// ---------- actions ----------

export const EMPTY_RETRO_ACTION = { title: "", owner: null, destination: RETRO_DESTINATION.BACKLOG, sprintId: "" };

// a card's text as a task title: one line, cut to the longest title a task can have (never in the middle of an emoji)
export const actionTitle = (body, mentions) =>
  docText(toDoc(body), mentions)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TASK_TITLE_MAX)
    .replace(/[\uD800-\uDBFF]$/, "")
    .trim();

// the retro after an action was created: last, and only once when a reload already brought it
export const addAction = (retro, action) => ({
  ...retro,
  actions: [...retro.actions.filter((other) => other.id !== action.id), action],
});

// what to say after creating one
export const actionCreatedText = ({ task }) => `${task.key} was created in ${task.sprintName ?? "the backlog"}.`;

// what the "Create action" window has wrong, by the backend's field names: the title and the owner are required,
// and so is a sprint when that's where the task goes
export const validateRetroAction = ({ title, owner, destination, sprintId }) => {
  const text = (title ?? "").trim();
  const errors = {};
  if (!text) errors.title = "Title is required";
  else if (text.length > TASK_TITLE_MAX) errors.title = `Use at most ${TASK_TITLE_MAX} characters`;
  if (!owner) errors.ownerId = "Choose an owner";
  if (destination === RETRO_DESTINATION.SPRINT && !sprintId) errors.sprintId = "Choose a sprint";
  return errors;
};

// the body of POST /retros/{id}/actions; `itemId` is the card it came from. No sprint = the backlog
export const retroActionRequest = ({ title, owner, destination, sprintId }, itemId = null) => ({
  title: title.trim(),
  ownerId: owner.userId,
  ...(itemId != null && { itemId }),
  ...(destination === RETRO_DESTINATION.SPRINT && { sprintId: Number(sprintId) }),
});
