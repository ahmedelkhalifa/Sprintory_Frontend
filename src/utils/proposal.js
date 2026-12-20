// The assistant's proposals (R35, PMP-200, backend ai-docs.md §7 and §14): pure helpers for the ProposalCard. The backend
// validates, previews and applies; these only word, arrange and decide which buttons work.
import { TASK_PRIORITIES, TASK_TYPES } from "../constants/tasks.js";
import { formatDate, formatMinutes } from "./format.js";
import { taskPath } from "./task.js";

export const PROPOSAL_STATUS = {
  PENDING: "PENDING",
  APPLIED: "APPLIED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
  EXPIRED: "EXPIRED",
};

export const PROPOSAL_STATUS_LABEL = {
  PENDING: "Waiting for you",
  APPLIED: "Applied",
  CANCELLED: "Cancelled",
  FAILED: "Failed",
  EXPIRED: "Expired",
};

// the suggested actions of an insight that can become a proposal (§14.6); every other type keeps opening its page
export const APPLYABLE_ACTION_TYPES = ["SET_PRIORITY", "RAISE_TASK_PRIORITY", "REASSIGN_TASK"];
export const canApplyAction = (action) => APPLYABLE_ACTION_TYPES.includes(action?.type);

// PENDING past `expiresAt` is shown as EXPIRED at once; the backend says the same from then on
export const effectiveStatus = (proposal, now = Date.now()) => {
  if (proposal.status === PROPOSAL_STATUS.PENDING && proposal.expiresAt && new Date(proposal.expiresAt).getTime() <= now) {
    return PROPOSAL_STATUS.EXPIRED;
  }
  return proposal.status;
};

export const proposalItems = (proposal) => proposal?.preview?.items ?? [];
export const isBatch = (proposal) => proposalItems(proposal).length > 1;

// ---- the preview ----

const FIELD_LABELS = {
  title: "Title",
  type: "Type",
  priority: "Priority",
  status: "Status",
  description: "Description",
  assignees: "Assignees",
  estimate: "Story points",
  estimateMinutes: "Time estimate",
  labels: "Labels",
  startDate: "Start date",
  dueDate: "Due date",
  sprint: "Sprint",
  milestone: "Milestone",
  parent: "Parent task",
  comment: "Comment",
};

// an action this version doesn't know (PMP-201) still gets a readable name
export const fieldLabel = (field) =>
  FIELD_LABELS[field] ?? String(field ?? "").replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

// Values come as plain text, but type and priority are enum values and dates are ISO dates (§14.4). null is an empty field
export const displayValue = (field, value) => {
  if (value == null || value === "" || (Array.isArray(value) && value.length === 0)) return null;
  if (Array.isArray(value)) return value.join(", ");
  const text = String(value);
  if (field === "priority") return TASK_PRIORITIES[text]?.label ?? text;
  if (field === "type") return TASK_TYPES[text]?.label ?? text;
  if (field === "startDate" || field === "dueDate") return formatDate(text) || text;
  if (field === "estimateMinutes" && /^\d+$/.test(text)) return formatMinutes(Number(text)) || text;
  return text;
};

// "Medium → High" only where something existed before; a new task or comment shows its values alone
const UPDATING_ACTIONS = ["UPDATE_TASKS"];
export const showsCurrent = (proposal, change) => UPDATING_ACTIONS.includes(proposal.actionType) || change.current != null;

// The preview cuts long texts at 500 characters; what the user applies must be readable whole (§14.9), so a description
// or comment comes from `parameters.items` (rich text). undefined: the item has no such text
export const fullRichText = (proposal, index, field) => {
  const key = field === "comment" ? "body" : field === "description" ? "description" : null;
  const value = key ? proposal.parameters?.items?.[index]?.[key] : undefined;
  return typeof value === "string" && value ? value : undefined;
};

// ---- ticking ----

// every position of the preview, all ticked to start with
export const allPositions = (proposal) => proposalItems(proposal).map((_, index) => index);

// ---- confirmations (§14.3) ----

const CONFIRMATION_BY_CODE = {
  OPEN_SUBTASKS_CONFIRMATION_REQUIRED: {
    type: "OPEN_SUBTASKS",
    message: "This task still has open subtasks. Move it to Done anyway.",
  },
  BLOCKED_TASK_CONFIRMATION_REQUIRED: {
    type: "BLOCKED_TASK",
    message: "This task is blocked by an open task. Move it forward anyway.",
  },
  SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED: {
    type: "SCHEDULE_CONFLICT",
    message: "These dates create a schedule conflict. Apply them anyway.",
  },
};

// A 409 can name a confirmation the card didn't show (a blocker was added meanwhile): { type, message } built from the
// code, never from the API's own message. null for any other error
export const confirmationFromError = (err) => {
  if (err?.response?.status !== 409) return null;
  return CONFIRMATION_BY_CODE[err.response.data?.code] ?? null;
};

// the confirmations to tick: the proposal's own, then the ones a 409 added
export const allConfirmations = (proposal, extra = []) => {
  const own = proposal.confirmations ?? [];
  return [...own, ...extra.filter((e) => !own.some((c) => c.type === e.type))];
};

export const normalizedText = (text) => String(text ?? "").trim().toLowerCase();

// Apply is possible when something is ticked, every confirmation is, and a destructive proposal's text matches
export const canApply = ({ proposal, ticked, confirmed, extra = [], typedText = "" }) => {
  if (effectiveStatus(proposal) !== PROPOSAL_STATUS.PENDING) return false;
  if (ticked.length === 0) return false;
  if (!allConfirmations(proposal, extra).every((c) => confirmed.includes(c.type))) return false;
  if (proposal.destructive && normalizedText(typedText) !== normalizedText(proposal.confirmationText)) return false;
  return true;
};

// The body of `POST …/apply`. A single item needs no `items`; a batch sends the ticked positions in order
export const applyBody = ({ proposal, ticked, confirmed, extra = [], typedText = "" }) => {
  const confirmations = allConfirmations(proposal, extra)
    .map((c) => c.type)
    .filter((type) => confirmed.includes(type));
  return {
    ...(isBatch(proposal) && { items: [...ticked].sort((a, b) => a - b) }),
    confirmations,
    ...(proposal.destructive && { confirmationText: typedText }),
  };
};

// ---- after Apply ----

export const resultFor = (proposal, index) => (proposal.results ?? []).find((result) => result.item === index);

// batch: how many items were ticked off
export const leftOutCount = (proposal) =>
  proposal.status === PROPOSAL_STATUS.APPLIED ? Math.max(0, proposalItems(proposal).length - (proposal.results ?? []).length) : 0;

// ---- Open in form (§14.9, 5) ----

const positive = (value) => (Number.isInteger(value) && value > 0 ? value : null);

// the starting values of CreateTaskDialog from a CREATE_TASKS item (assignees as members that carry only an id; the
// picker fills in the names it knows). Labels, sprint and milestone have no field in that window
export const createTaskPrefill = (item = {}) => ({
  ...(item.title != null && { title: String(item.title) }),
  ...(item.type && { type: item.type }),
  ...(item.priority && { priority: item.priority }),
  ...(item.estimate != null && { estimate: String(item.estimate) }),
  ...(Array.isArray(item.assigneeIds) && { assignees: item.assigneeIds.map((userId) => ({ userId })) }),
  ...(item.startDate && item.dueDate && { startDate: item.startDate, dueDate: item.dueDate }),
  ...(typeof item.description === "string" && { description: item.description }),
});

// Where "Open in form" goes: the create window for new tasks, else the page of the task the change is about (edits and
// comments are made on the task's own page). null: no button (more than one item, or an action without a task page)
export const openInFormTarget = (proposal, workspace, project) => {
  if (!proposal || proposal.status !== PROPOSAL_STATUS.PENDING || (proposal.parameters?.items ?? []).length !== 1) return null;
  const item = proposal.parameters.items[0];
  switch (proposal.actionType) {
    case "CREATE_TASKS":
      return { kind: "create-task", values: createTaskPrefill(item) };
    case "UPDATE_TASKS":
    case "ADD_COMMENT": {
      const id = positive(item.taskId);
      return id ? { kind: "page", to: taskPath(workspace, project, id) } : null;
    }
    case "CREATE_SUBTASKS": {
      const id = positive(item.parentTaskId);
      return id ? { kind: "page", to: taskPath(workspace, project, id) } : null;
    }
    default:
      return null;
  }
};
