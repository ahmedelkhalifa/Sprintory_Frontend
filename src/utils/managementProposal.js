// The assistant's planning, management and destructive actions (R35, PMP-201, backend ai-docs.md §16): pure helpers that
// word their previews, warnings and results for the shared ProposalCard. The backend validates, previews and applies;
// nothing here decides whether a change is allowed. Its preview sends every value as text (enum codes, ISO dates, "[a, b]"
// lists, a few bare ids), so each field gets the words the matching screen uses.
import { PROJECT_STATUS_LABEL } from "../constants/projects.js";
import { RETRO_COLUMNS, RETRO_STATUS } from "../constants/retro.js";
import { allocationsPath } from "./allocation.js";
import { formatDate, formatMinutes } from "./format.js";
import { milestonePath, projectMilestonesPath, projectRoleLabel, projectSettingsPath, projectTabPath } from "./project.js";
import { retroPath } from "./retro.js";
import { goalAchievedLabel, sprintPath } from "./sprint.js";
import { taskPath } from "./task.js";

const MIXED_BATCH = "MANAGEMENT_BATCH";

// what each action does, for the rows of a mixed batch (a single action's card has the backend's own summary)
export const MANAGEMENT_ACTIONS = {
  REORDER_BACKLOG: "Move in backlog",
  PLAN_SPRINT: "Plan sprint",
  EDIT_SPRINT: "Edit sprint",
  MOVE_SPRINT_TASKS: "Move to sprint",
  START_SPRINT: "Start sprint",
  CLOSE_SPRINT: "Close sprint",
  CANCEL_SPRINT: "Cancel sprint",
  CREATE_MILESTONE: "Create milestone",
  EDIT_MILESTONE: "Edit milestone",
  LINK_MILESTONE_TASKS: "Set milestone",
  DELETE_MILESTONE: "Delete milestone",
  RESTORE_MILESTONE: "Restore milestone",
  ADD_DEPENDENCY: "Add dependency",
  REMOVE_DEPENDENCY: "Remove dependency",
  LOG_TIME: "Log time",
  EDIT_TIME: "Edit time entry",
  DELETE_TIME: "Delete time entry",
  CREATE_ALLOCATION: "Create allocation",
  EDIT_ALLOCATION: "Edit allocation",
  OPEN_RETRO: "Open retrospective",
  ADD_RETRO_CARDS: "Add retrospective card",
  CREATE_RETRO_ACTIONS: "Create action item",
  CLOSE_RETRO: "Close retrospective",
  ADD_BOARD_COLUMN: "Add column",
  EDIT_BOARD_COLUMN: "Edit column",
  REORDER_BOARD_COLUMNS: "Reorder columns",
  DELETE_BOARD_COLUMN: "Delete column",
  ADD_PROJECT_MEMBERS: "Add member",
  SET_PROJECT_ROLES: "Change roles",
  REMOVE_PROJECT_MEMBER: "Remove member",
  DELETE_TASK: "Delete task",
  RESTORE_TASK: "Restore task",
  COMPLETE_PROJECT: "Complete project",
  ARCHIVE_PROJECT: "Archive project",
  REOPEN_PROJECT: "Reopen project",
};

export const isMixedBatch = (proposal) => proposal?.actionType === MIXED_BATCH;
export const isManagement = (proposal) => isMixedBatch(proposal) || Object.hasOwn(MANAGEMENT_ACTIONS, proposal?.actionType);

// one item's own action and parameters: a mixed batch wraps them ({ actionType, parameters })
export const itemAction = (proposal, index) => {
  const item = proposal?.parameters?.items?.[index] ?? {};
  return isMixedBatch(proposal)
    ? { type: item.actionType ?? "", parameters: item.parameters ?? {} }
    : { type: proposal?.actionType ?? "", parameters: item };
};

const allActions = (proposal) => (proposal?.preview?.items ?? []).map((_, index) => itemAction(proposal, index).type);

// ---- what a preview value says ----

const LABELS = {
  start: "Start date",
  end: "End date",
  "target date": "Target date",
  "WIP limit": "WIP limit",
  "allocation %": "Allocation",
  minutes: "Time",
  capacity: "Capacity",
  after: "After column",
  "after task": "After task",
  entry: "Time entry",
};
const label = (field) => LABELS[field] ?? String(field ?? "").replace(/^./, (c) => c.toUpperCase());

const SPRINT_STATUS = { PLANNED: "Planned", ACTIVE: "Active", COMPLETED: "Completed", CANCELLED: "Cancelled" };
const CATEGORY = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" };
const OPEN_TASKS_TEXT = { LEAVE_OPEN: "Leave open", CLOSE_AS_WONT_DO: "Close as won't do" };
const DATE_FIELDS = ["start", "end", "date", "target date"];

const retroColumn = (value) => RETRO_COLUMNS.find((column) => column.value === value)?.label ?? value;
const dateText = (value) => formatDate(value) || value;
const minutesText = (value) => (/^\d+$/.test(value) ? formatMinutes(Number(value)) : value);
// dates inside a sentence ("120% on 2027-01-04")
const withDates = (value) => value.replace(/\b\d{4}-\d{2}-\d{2}\b/g, dateText);

// a list sent as "[a, b]"; an unfinished one (cut at 500 characters) has no closing bracket
const unwrapped = (value) => (value.startsWith("[") ? value.slice(1).replace(/\]$/, "") : value);
// "MOB-1 Login, now, MOB-2 Pay" -> two tasks: only a comma before a task key separates them
const taskList = (value) => {
  const text = unwrapped(value).trim();
  return text ? text.split(/,\s+(?=[A-Z][A-Z0-9]*-\d+\s)/) : [];
};

// "TOP " / "AFTER MOB-31"; the current one is a place in the list
const positionText = (value) => {
  const text = value.trim();
  if (/^\d+$/.test(text)) return `#${text}`;
  return text.charAt(0) + text.slice(1).replace(/^[A-Z]+/, (word) => word.toLowerCase());
};

const entryText = (value) => {
  const entry = /^(\S+) \/ (\d+) min$/.exec(value);
  return entry ? `${dateText(entry[1])}, ${minutesText(entry[2])}` : value;
};

const valueText = (type, field, value, template) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text === "" || text === "[]") return null;
  if (DATE_FIELDS.includes(field)) return dateText(text);
  switch (field) {
    case "status":
      return type === "CLOSE_RETRO" ? (RETRO_STATUS[text]?.label ?? text) : (SPRINT_STATUS[text] ?? text);
    case "state":
      return PROJECT_STATUS_LABEL[text] ?? text;
    case "roles":
    case "membership":
      return text.split(", ").map((role) => projectRoleLabel(role, template)).join(", ");
    case "category":
      return CATEGORY[text] ?? text;
    case "column":
      return type === "ADD_RETRO_CARDS" ? retroColumn(text) : text;
    case "minutes":
      return minutesText(text);
    case "allocation %":
      return `${text}%`;
    case "peak load":
      return withDates(text);
    case "warnings":
      return withDates(unwrapped(text));
    case "position":
      return positionText(text);
    case "goal achieved":
      return goalAchievedLabel(text) || text;
    case "open tasks":
      return OPEN_TASKS_TEXT[text] ?? text;
    case "entry":
      return entryText(text);
    case "order":
      return unwrapped(text);
    // the backend sends a bare id here, so say that it is one
    case "after":
      return `Column with id ${text}`;
    case "after task":
      return `Task with id ${text}`;
    case "card":
      return type === "CREATE_RETRO_ACTIONS" ? `Card with id ${text}` : text;
    default:
      return text;
  }
};

// the preview cuts at 500 characters, and the user must be able to read everything they apply, so a long text comes
// whole from the parameters. These are plain text here, unlike a task's description
const TEXT_PARAMETERS = {
  name: "name",
  title: "title",
  goal: "goal",
  note: "note",
  description: "description",
  reason: "reason",
  "goal note": "goalNote",
  "lessons learned": "lessonsLearned",
};
const wholeText = (type, field, proposed, parameters) => {
  const key = field === "card" && type === "ADD_RETRO_CARDS" ? "body" : TEXT_PARAMETERS[field];
  const whole = key ? parameters[key] : undefined;
  return typeof proposed === "string" && proposed.endsWith("…") && typeof whole === "string" ? whole : proposed;
};

// what the card asks the person for is a field under the preview, so its placeholder isn't a value
const PLACEHOLDERS = ["Choose on card", "Choose target on card", "Enter on card"];

// actions that edit something, where an empty value before is worth showing ("None → 30"). Anywhere else an empty
// current value means the row is new or only a fact
const EDITS = [
  "EDIT_SPRINT",
  "EDIT_MILESTONE",
  "EDIT_TIME",
  "EDIT_ALLOCATION",
  "EDIT_BOARD_COLUMN",
  "LINK_MILESTONE_TASKS",
];
const FACTS = ["peak load", "warnings"];
const AFFECTED_COUNTS = ["linked tasks", "assigned tasks", "unfinished tasks", "tasks and subtasks"];

// One item's changes as the card shows them: [{ field, label, current, proposed, list, arrow, warning }].
// `arrow`: "current → proposed"; without it only `proposed` shows. `list`: several lines. A field an edit leaves as it
// is shows its value once, and one that is empty before and after isn't shown at all.
export const managementRows = (proposal, index, template) => {
  const { type, parameters } = itemAction(proposal, index);
  const rows = [];
  for (const change of proposal?.preview?.items?.[index]?.changes ?? []) {
    const { field } = change;
    const row = { field, label: label(field), current: null, proposed: null, list: null, arrow: false, warning: field === "warnings" };

    // the cards of a new retrospective come as a raw dump, the parameters have them in order
    if (type === "OPEN_RETRO" && field === "cards") {
      const cards = parameters.cards ?? [];
      if (cards.length > 0) rows.push({ ...row, list: cards.map((card) => `${retroColumn(card.column)}: ${card.body}`) });
      continue;
    }
    // the tasks a new sprint takes; a cut list still says how many there are
    if (type === "PLAN_SPRINT" && field === "tasks") {
      const list = taskList(String(change.proposed ?? ""));
      const missing = (parameters.taskIds?.length ?? 0) - list.length;
      if (list.length > 0) rows.push({ ...row, list: missing > 0 ? [...list, `and ${missing} more`] : list });
      continue;
    }
    // the subtasks a deleted task takes with it
    if (type === "DELETE_TASK" && field === "subtasks") {
      const list = taskList(String(change.current ?? ""));
      if (list.length > 0) rows.push({ ...row, label: "Subtasks deleted too", list });
      continue;
    }

    const asked = PLACEHOLDERS.includes(change.proposed);
    // the retrospective's id says nothing to a person
    const current = type === "OPEN_RETRO" && field === "retrospective" ? null : valueText(type, field, change.current, template);
    const proposed = asked ? null : valueText(type, field, wholeText(type, field, change.proposed, parameters), template);
    if (asked) {
      if (current !== null) rows.push({ ...row, proposed: current });
      continue;
    }
    if (current === null && proposed === null) continue;
    // nothing is linked, assigned or unfinished, so nothing happens to it
    if (AFFECTED_COUNTS.includes(field) && current === "0") {
      rows.push({ ...row, proposed: "None" });
      continue;
    }
    const edits = EDITS.includes(type) && !FACTS.includes(field);
    rows.push({ ...row, current, proposed, arrow: current !== proposed && (current !== null || edits) });
  }
  return rows;
};

// ---- destructive actions ----

const DESTRUCTIVE_WARNINGS = {
  DELETE_TASK: "This deletes the task and all its subtasks.",
  DELETE_MILESTONE: "This deletes the milestone. Its tasks stay, but lose their milestone.",
  DELETE_BOARD_COLUMN: "This deletes the column. Its tasks move to the target column.",
  CANCEL_SPRINT: "This ends the sprint as cancelled. Its unfinished tasks go back to the backlog, and it can't be started again.",
  REMOVE_PROJECT_MEMBER: "This removes the person from the project, unassigns their tasks and ends their allocations.",
  COMPLETE_PROJECT: "This completes the project. Nobody can change it until it is reopened.",
  ARCHIVE_PROJECT: "This archives the project. Nobody can change it until it is reopened.",
};
export const destructiveWarning = (proposal) =>
  DESTRUCTIVE_WARNINGS[proposal?.actionType] ?? "Check what will be lost before you apply this.";

// ---- a closed project ----

// Why this proposal can't be applied now, "" when it can: a completed or archived project takes only its own reopening,
// and an archived workspace takes nothing. The backend refuses the rest anyway, for good (FAILED), so the card doesn't
// let the person waste the proposal
export const closedApplyText = (proposal, { readOnly, workspaceArchived }) => {
  if (workspaceArchived) return "This workspace is archived, so nothing can be applied.";
  if (readOnly && proposal?.actionType !== "REOPEN_PROJECT") {
    return "This project is read-only, so this can't be applied. Reopen the project first.";
  }
  return "";
};

// ---- after Apply ----

// what the person chose or typed on the card, in words: [{ name, label, value }]
export const resultInputs = (proposal, result) => {
  const fields = proposal?.preview?.items?.[result?.item]?.inputs ?? [];
  return fields
    .filter((field) => result?.inputs?.[field.name] != null)
    .map((field) => {
      const value = result.inputs[field.name];
      return {
        name: field.name,
        label: field.label,
        value: (field.choices ?? []).find((choice) => choice.value === value)?.label ?? value,
      };
    });
};

// what a delete leaves has no page to open
export const hasResultPage = (proposal) => !["DELETE_TASK", "DELETE_MILESTONE"].includes(proposal?.actionType);

// a service's warnings come as one text or as "[a, b]"
export const resultWarning = (warning) => (warning ? withDates(unwrapped(String(warning))) : "");

const PROJECT_ACTIONS = [
  "ADD_PROJECT_MEMBERS",
  "SET_PROJECT_ROLES",
  "REMOVE_PROJECT_MEMBER",
  "COMPLETE_PROJECT",
  "ARCHIVE_PROJECT",
  "REOPEN_PROJECT",
];
const SPRINT_ACTIONS = ["PLAN_SPRINT", "EDIT_SPRINT", "START_SPRINT", "CLOSE_SPRINT", "CANCEL_SPRINT"];

// what stays on screen around the card and has to load again: the project itself (state, the caller's own permissions,
// the members in the header) and the sprints a summary can be about
export const changesProject = (proposal) => allActions(proposal).some((type) => PROJECT_ACTIONS.includes(type));
export const changesSprints = (proposal) => allActions(proposal).some((type) => SPRINT_ACTIONS.includes(type));

// ---- the page where the change is made by hand ----

const positive = (value) => (Number.isInteger(value) && value > 0 ? value : null);

// { label, to } for one management item, null without a page. The proposal stays pending
export const managementPage = (proposal, workspace, project) => {
  const { type, parameters } = itemAction(proposal, 0);
  const tab = (id, text) => ({ label: text, to: projectTabPath(workspace, project, id) });
  const settings = (section, text) => ({ label: text, to: projectSettingsPath(workspace, project, section) });
  const task = (id) => (positive(id) ? { label: "Open task", to: taskPath(workspace, project, id) } : null);
  const milestones = { label: "Open milestones", to: projectMilestonesPath(workspace, project) };
  switch (type) {
    case "REORDER_BACKLOG":
    case "PLAN_SPRINT":
    case "EDIT_SPRINT":
    case "MOVE_SPRINT_TASKS":
    case "START_SPRINT":
      return tab("backlog", "Open backlog");
    case "CLOSE_SPRINT":
    case "CANCEL_SPRINT":
      return tab("board", "Open board");
    case "CREATE_MILESTONE":
    case "RESTORE_MILESTONE":
      return milestones;
    case "EDIT_MILESTONE":
    case "DELETE_MILESTONE":
      return positive(parameters.milestoneId)
        ? { label: "Open milestone", to: milestonePath(workspace, project, parameters.milestoneId) }
        : milestones;
    case "ADD_DEPENDENCY":
    case "REMOVE_DEPENDENCY":
      return task(parameters.blockedId);
    case "LINK_MILESTONE_TASKS":
    case "LOG_TIME":
    case "EDIT_TIME":
    case "DELETE_TIME":
    case "DELETE_TASK":
      return task(parameters.taskId);
    case "CREATE_ALLOCATION":
    case "EDIT_ALLOCATION":
      return { label: "Open allocations", to: allocationsPath(workspace, project, positive(parameters.userId)) };
    case "OPEN_RETRO":
      return positive(parameters.sprintId)
        ? { label: "Open sprint", to: sprintPath(workspace, project, parameters.sprintId) }
        : null;
    case "ADD_RETRO_CARDS":
    case "CREATE_RETRO_ACTIONS":
    case "CLOSE_RETRO":
      return positive(parameters.retroId)
        ? { label: "Open retrospective", to: retroPath(workspace, project, parameters.retroId) }
        : null;
    case "ADD_BOARD_COLUMN":
    case "EDIT_BOARD_COLUMN":
    case "REORDER_BOARD_COLUMNS":
    case "DELETE_BOARD_COLUMN":
      return settings("board", "Open board columns");
    case "ADD_PROJECT_MEMBERS":
    case "SET_PROJECT_ROLES":
    case "REMOVE_PROJECT_MEMBER":
      return settings("people", "Open members");
    case "COMPLETE_PROJECT":
    case "ARCHIVE_PROJECT":
    case "REOPEN_PROJECT":
      return settings("archive", "Open settings");
    default:
      return null;
  }
};
