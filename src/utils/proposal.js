// The assistant's proposals (R35, PMP-200, backend ai-docs.md §7 and §15): pure helpers for the ProposalCard. The backend
// validates, previews and applies; these only word, arrange and decide which buttons work. The planning, management and
// destructive actions (PMP-201, §16) have their own words in managementProposal.js.
import { TASK_PRIORITIES, TASK_TYPES } from "../constants/tasks.js";
import { formatDate, formatMinutes } from "./format.js";
import { MANAGEMENT_ACTIONS, isManagement, isMixedBatch, managementPage } from "./managementProposal.js";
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

// the suggested actions of an insight that can become a proposal (§15.6, §16.5); every other type keeps opening its page.
// A move in the backlog can only be "to the top"
export const APPLYABLE_ACTION_TYPES = ["SET_PRIORITY", "RAISE_TASK_PRIORITY", "REASSIGN_TASK"];
export const canApplyAction = (action) =>
  APPLYABLE_ACTION_TYPES.includes(action?.type) ||
  (action?.type === "REPRIORITIZE_TASK" && action.parameters?.position === "TOP");

// ---- the Apply button of a suggested action ----

// "MOB-12" out of "MOB-12 Login crash"
// a task key anywhere in a text ("Review MOB-12 before the sprint ends")
const keyIn = (text) => (typeof text === "string" ? /\b[A-Z][A-Z0-9]+-\d+\b/.exec(text)?.[0] ?? null : null);
const keyOf = (label) => (typeof label === "string" ? /^[A-Z][A-Z0-9]+-\d+/.exec(label.trim())?.[0] ?? null : null);

// The button is named after the change it previews, not after the backend's advice ("Review MOB-12 …" and "Work on
// blocker first" are both RAISE_TASK_PRIORITY). The task is named when the row has several actions or the action is
// about another task than the row (a blocker): `context` is { sources, subjectId, several }, from the insight
export const applyActionText = (action, { sources = [], subjectId = null, several = false } = {}) => {
  const { taskId, priority } = action?.parameters ?? {};
  const level = TASK_PRIORITIES[priority]?.label;
  const names = {
    SET_PRIORITY: level ? `Set priority to ${level}` : "Set priority",
    RAISE_TASK_PRIORITY: "Raise priority",
    REASSIGN_TASK: "Reassign task",
    REPRIORITIZE_TASK: "Move to top of backlog",
  };
  const base = names[action?.type] ?? String(action?.label ?? "Apply");
  // a stuck column's only source is the column, so the key falls back to the one in the action's own label
  const key =
    keyOf(sources.find((source) => source?.type === "TASK" && source.id === taskId)?.label) ?? keyIn(action?.label);
  const other = taskId != null && subjectId != null && taskId !== subjectId;
  return key && (several || other) ? `${base} (${key})` : base;
};

// PENDING past `expiresAt` is shown as EXPIRED at once; the backend says the same from then on
export const effectiveStatus = (proposal, now = Date.now()) => {
  if (proposal.status === PROPOSAL_STATUS.PENDING && proposal.expiresAt && new Date(proposal.expiresAt).getTime() <= now) {
    return PROPOSAL_STATUS.EXPIRED;
  }
  return proposal.status;
};

export const proposalItems = (proposal) => proposal?.preview?.items ?? [];
export const isBatch = (proposal) => proposalItems(proposal).length > 1;
// a management batch is applied whole (`allItemsRequired`), so its items have no checkboxes
export const canPickItems = (proposal) => isBatch(proposal) && !proposal.allItemsRequired;

// ---- the card's header and its Apply button ----

// what a task proposal does, by its action: the header's words for one item and for several, and what one item is
const TASK_ACTION_KINDS = {
  CREATE_TASKS: { one: "New task", many: "New tasks", noun: "task" },
  UPDATE_TASKS: { one: "Task change", many: "Task changes", noun: "task" },
  CREATE_SUBTASKS: { one: "New subtask", many: "New subtasks", noun: "subtask" },
  ADD_COMMENT: { one: "New comment", many: "New comments", noun: "comment" },
};

// the kind of change, first in the card's header: "Task changes", "Close sprint", "Several changes" for a mixed batch
export const proposalKindLabel = (proposal) => {
  const type = proposal?.actionType;
  if (isMixedBatch(proposal)) return "Several changes";
  if (Object.hasOwn(MANAGEMENT_ACTIONS, type ?? "")) return MANAGEMENT_ACTIONS[type];
  const kind = TASK_ACTION_KINDS[type];
  if (!kind) return "Proposed change";
  return isBatch(proposal) ? kind.many : kind.one;
};

// how big it is, at the header's other end: "3 tasks", "2 of 3 tasks" while some are unticked; "" for one item
export const proposalScope = (proposal, tickedCount) => {
  const total = proposalItems(proposal).length;
  if (total < 2) return "";
  const nouns = `${TASK_ACTION_KINDS[proposal?.actionType]?.noun ?? "change"}s`;
  if (canPickItems(proposal) && tickedCount != null && tickedCount < total) return `${tickedCount} of ${total} ${nouns}`;
  return `${total} ${nouns}`;
};

// Apply's words: a destructive one is named after what it does ("Delete task"), a batch with items left out says how
// many go ("Apply 2 of 3"), everything else is "Apply"
export const applyButtonText = (proposal, tickedCount) => {
  if (proposal?.destructive) return MANAGEMENT_ACTIONS[proposal.actionType] ?? "Apply";
  const total = proposalItems(proposal).length;
  if (canPickItems(proposal) && tickedCount != null && tickedCount > 0 && tickedCount < total) {
    return `Apply ${tickedCount} of ${total}`;
  }
  return "Apply";
};

// an item's name split into its task key and the rest ("MOB-12 Login crash"), so the key can be gray; no key: key null
export const labelParts = (label) => {
  const text = String(label ?? "");
  const key = keyOf(text);
  return key ? { key, rest: text.trim().slice(key.length).trim() } : { key: null, rest: text };
};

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

// a field this version doesn't know still gets a readable name
export const fieldLabel = (field) =>
  FIELD_LABELS[field] ?? String(field ?? "").replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

// Values come as plain text, but type and priority are enum values and dates are ISO dates (§15.4). null is an empty field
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

// The preview cuts long texts at 500 characters; what the user applies must be readable whole (§15.9), so a description
// or comment comes from `parameters.items` (rich text). undefined: the item has no such text
export const fullRichText = (proposal, index, field) => {
  if (isManagement(proposal)) return undefined; // its texts are plain
  const key = field === "comment" ? "body" : field === "description" ? "description" : null;
  const value = key ? proposal.parameters?.items?.[index]?.[key] : undefined;
  return typeof value === "string" && value ? value : undefined;
};

// ---- ticking ----

// every position of the preview, all ticked to start with
export const allPositions = (proposal) => proposalItems(proposal).map((_, index) => index);

// ---- what the card asks for (§16.2) ----

// the required fields of the preview: [{ name, label, kind: SELECT | TEXT, choices, maxLength }]. Only a card with one
// item has them; older stored cards have none
export const proposalInputs = (proposal) => proposalItems(proposal).flatMap((item) => item.inputs ?? []);

// a choice has to be one of the offered ones, a text not blank and not too long
const isInputComplete = (field, value) => {
  const text = String(value ?? "").trim();
  if (!text) return false;
  if (field.kind === "SELECT") return (field.choices ?? []).some((choice) => choice.value === text);
  return field.maxLength == null || text.length <= field.maxLength;
};
export const areInputsComplete = (proposal, inputs = {}) =>
  proposalInputs(proposal).every((field) => isInputComplete(field, inputs[field.name]));

// ---- confirmations (§15.3) ----

const CONFIRMATION_BY_CODE = {
  EARLY_CLOSE_CONFIRMATION_REQUIRED: {
    type: "EARLY_SPRINT_CLOSE",
    message: "The sprint has not reached its end date. Close it early anyway.",
  },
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

// the text a destructive proposal asks to type, ignoring case and the spaces around it like the backend. Without a
// `confirmationText` nothing matches: a destructive card never applies unconfirmed
export const typedTextMatches = (proposal, typedText) =>
  !proposal.destructive ||
  (normalizedText(proposal.confirmationText) !== "" && normalizedText(typedText) === normalizedText(proposal.confirmationText));

// Apply is possible when something is ticked, every confirmation is, everything the card asks for is there and a
// destructive proposal's text matches
export const canApply = ({ proposal, ticked, confirmed, extra = [], typedText = "", inputs = {} }) => {
  if (effectiveStatus(proposal) !== PROPOSAL_STATUS.PENDING) return false;
  if (ticked.length === 0) return false;
  if (!allConfirmations(proposal, extra).every((c) => confirmed.includes(c.type))) return false;
  return areInputsComplete(proposal, inputs) && typedTextMatches(proposal, typedText);
};

// The body of `POST …/apply`. A single item and a management batch need no `items` (all of them); a batch of task changes
// sends the ticked positions in order. `inputs` has exactly the names the preview asks for, the backend refuses others
export const applyBody = ({ proposal, ticked, confirmed, extra = [], typedText = "", inputs = {} }) => {
  const fields = proposalInputs(proposal);
  const confirmations = allConfirmations(proposal, extra)
    .map((c) => c.type)
    .filter((type) => confirmed.includes(type));
  return {
    ...(canPickItems(proposal) && { items: [...ticked].sort((a, b) => a - b) }),
    confirmations,
    ...(proposal.destructive && { confirmationText: typedText }),
    ...(fields.length > 0 && {
      inputs: Object.fromEntries(fields.map((field) => [field.name, String(inputs[field.name] ?? "").trim()])),
    }),
  };
};

// ---- after Apply ----

export const resultFor = (proposal, index) => (proposal.results ?? []).find((result) => result.item === index);

// batch: how many items were ticked off
export const leftOutCount = (proposal) =>
  proposal.status === PROPOSAL_STATUS.APPLIED ? Math.max(0, proposalItems(proposal).length - (proposal.results ?? []).length) : 0;

// ---- Open in form (§15.9, 5) ----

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

// what the proposal sets that the create window has no field for, in words ("labels and sprint"); "" when nothing
export const droppedByForm = (item = {}) => {
  const dropped = [];
  if (Array.isArray(item.labels) && item.labels.length > 0) dropped.push("labels");
  if (item.sprintId != null) dropped.push("sprint");
  if (item.milestoneId != null) dropped.push("milestone");
  return dropped.length > 1 ? `${dropped.slice(0, -1).join(", ")} and ${dropped.at(-1)}` : (dropped[0] ?? "");
};

// Where "Open in form" goes: the create window for new tasks, else the page of the task the change is about (the edit
// fields and the comment box are on the task's own page, and are not filled in). `label` is the button's text, `note`
// what the form won't carry over. null: no button (more than one item, or an action without a task page)
export const openInFormTarget = (proposal, workspace, project) => {
  if (!proposal || proposal.status !== PROPOSAL_STATUS.PENDING || (proposal.parameters?.items ?? []).length !== 1) return null;
  const item = proposal.parameters.items[0];
  switch (proposal.actionType) {
    case "CREATE_TASKS": {
      const dropped = droppedByForm(item);
      return {
        kind: "create-task",
        label: "Open in form",
        values: createTaskPrefill(item),
        note: dropped ? `The form doesn't take the ${dropped}. Set them after creating the task.` : "",
      };
    }
    case "UPDATE_TASKS":
    case "ADD_COMMENT": {
      const id = positive(item.taskId);
      return id ? { kind: "page", label: "Open task", to: taskPath(workspace, project, id), note: "" } : null;
    }
    case "CREATE_SUBTASKS": {
      const id = positive(item.parentTaskId);
      return id ? { kind: "page", label: "Open task", to: taskPath(workspace, project, id), note: "" } : null;
    }
    default: {
      // planning and management have no prefilled form, so the page where it's done by hand (§15.9, 5)
      const page = managementPage(proposal, workspace, project);
      return page ? { kind: "page", ...page, note: "" } : null;
    }
  }
};

// a change the assistant made for a user (task history and audit log `source`, R35)
export const VIA_ASSISTANT_TEXT = "via Rin";
export const isViaAssistant = (entry) => entry?.source === "ASSISTANT";
