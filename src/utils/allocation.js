// Allocations (R20, PMP-52, backend allocations-docs.md): pure helpers for the Team capacity card, the Allocations
// page, the allocation dialog and the task page's section. The backend works out every total, peak and warning;
// these only shape the forms and word the answers.
import { PERMISSIONS } from "../constants/projects.js";
import { can, projectPath } from "./project.js";

export const ALLOCATION_PERCENT_MIN = 1;
export const ALLOCATION_PERCENT_MAX = 100;
export const ALLOCATION_NOTE_MAX = 200;
// the dialog asks for the load this long after the last change (§7.3)
export const ALLOCATION_LOAD_DELAY_MS = 300;

// our own words for the refusals; the rest (400 BAD_REQUEST, 409 ALLOCATION_OVERLAP, the read-only 409s) keep the
// backend's exact messages, which the contract says can be shown as they are
export const ALLOCATION_ERROR_MESSAGES = {
  ACCESS_DENIED: "You don't have permission to see or change allocations here.",
  RESOURCE_NOT_FOUND: "This allocation no longer exists, or you no longer have access to it.",
};

// a reload makes the page read-only after these (§7.2 step 8): the project was completed or the workspace archived
export const ALLOCATION_READ_ONLY_CODES = ["CONFLICT", "WORKSPACE_ARCHIVED"];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

// may the caller see anything about allocations here? A Viewer has none of the three and gets no card, page or
// section (and no request is made)
export const canSeeAllocations = (project) =>
  [PERMISSIONS.ALLOCATION_MANAGE, PERMISSIONS.ALLOCATION_VIEW_ALL, PERMISSIONS.ALLOCATION_VIEW_OWN].some((permission) =>
    can(project, permission),
  );

// the Allocations page (not a tab): …/projects/15/allocations, with ?user=7 for one person
export const allocationsPath = (workspace, project, userId = null) =>
  `${projectPath(workspace, project)}/allocations${userId != null ? `?user=${userId}` : ""}`;

// "?user=7" → 7; anything else → null (show everyone)
export const allocationUserParam = (value) => {
  const id = Number(value);
  return value != null && value !== "" && Number.isInteger(id) && id > 0 ? id : null;
};

// ---- dates and periods ----

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayYearFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const asDate = (iso) => new Date(`${iso}T00:00:00Z`);

// "5 Jan 2027" (dates are calendar days, so read in UTC: never a day early in a time zone behind it)
export const allocationDate = (iso) => (iso && ISO_DAY.test(iso) ? dayYearFormat.format(asDate(iso)) : "");

// "5 Jan – 30 Jan 2027", "28 Dec 2026 – 5 Jan 2027", "5 Jan 2027" for one day,
// "from 5 Jan 2027, until further notice" without an end date
export const allocationPeriod = ({ startDate, endDate } = {}) => {
  if (!startDate) return "";
  if (!endDate) return `from ${allocationDate(startDate)}, until further notice`;
  if (endDate === startDate) return allocationDate(startDate);
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  const start = sameYear ? dayFormat.format(asDate(startDate)) : allocationDate(startDate);
  return `${start} – ${allocationDate(endDate)}`;
};

// "60% · 5 Jan – 30 Jan 2027"
export const allocationLabel = (allocation) =>
  allocation ? `${allocation.percent}% · ${allocationPeriod(allocation)}` : "";

// over before `today` (the server's date from the list): shown greyed out
export const isPastAllocation = (allocation, today) => Boolean(allocation?.endDate && today && allocation.endDate < today);

// ---- the Allocations page's person cards ----

// an allocation's state against the server's `today`, in the app's state colors (an active sprint is green too)
export const ALLOCATION_STATUS = {
  ACTIVE: { label: "Active", tone: "success.main" },
  PLANNED: { label: "Planned", tone: "text.secondary" },
  ENDED: { label: "Ended", tone: "text.disabled" },
};

// "PLANNED" before its start, "ENDED" after its end (as isPastAllocation), otherwise "ACTIVE"
export const allocationStatus = (allocation, today) => {
  if (today && allocation?.startDate > today) return "PLANNED";
  if (isPastAllocation(allocation, today)) return "ENDED";
  return "ACTIVE";
};

// the End column: "30 Jan 2027", or "Ongoing" without an end date
export const allocationEndText = (allocation) => (allocation?.endDate ? allocationDate(allocation.endDate) : "Ongoing");

// under the name: how many allocations (project and task ones) the person has here
export const allocationCountText = (count) => {
  if (!count) return "No allocations yet";
  return `${count} allocation ${count === 1 ? "period" : "periods"}`;
};

// the "Total allocation" bar's color: none at 0, green up to 80%, amber from 81% (the workload's "Near full")
export const currentPercentTone = (percent) => {
  if (!percent) return null;
  return percent > 80 ? "warning.main" : "success.main";
};

// the delete question (§7.2): "Remove Damir Gabaidullin's allocation of 60% (5 Jan – 30 Jan 2027)?"
export const deleteAllocationQuestion = (allocation) => {
  const on = allocation?.task ? ` on ${allocation.task.key}` : "";
  return `Remove ${allocation?.user?.name ?? "this person"}'s allocation of ${allocation?.percent}%${on} (${allocationPeriod(allocation)})?`;
};

// the people shown on the page: everyone, or only the one in ?user= (none when they have no row)
export const visiblePeople = (people = [], userId = null) =>
  userId == null ? people : people.filter((person) => person.user.id === userId);

// ---- the dialog ----

// the window's fields. `task` (a task response) suggests its dates when it has both (criterion 18); a new project
// allocation starts on `today` (the user's own day) with no end
export const allocationFormValues = ({ allocation = null, userId = null, task = null, today = "" } = {}) => {
  if (allocation) {
    return {
      userId: allocation.user.id,
      percent: String(allocation.percent),
      startDate: allocation.startDate,
      endDate: allocation.endDate ?? "",
      untilFurtherNotice: !allocation.endDate,
      note: allocation.note ?? "",
    };
  }
  const taskDates = Boolean(task?.startDate && task?.dueDate);
  return {
    userId: userId ?? "",
    percent: "",
    startDate: taskDates ? task.startDate : today,
    endDate: taskDates ? task.dueDate : "",
    untilFurtherNotice: !taskDates,
    note: "",
  };
};

// the percent as a whole number from 1 to 100, or null ("60" → 60; "60.5", "abc", "0", "101" → null)
export const parsePercent = (text) => {
  const value = String(text ?? "").trim();
  if (!/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= ALLOCATION_PERCENT_MIN && number <= ALLOCATION_PERCENT_MAX ? number : null;
};

// { userId?, percent?, startDate?, endDate?, note? } with only the invalid fields (backend field names, so the
// backend's fieldErrors land on the same fields). `needsUser` on create, when the person is chosen in the window
export const validateAllocation = (values, { needsUser = false } = {}) => {
  const errors = {};
  if (needsUser && (values.userId === "" || values.userId == null)) errors.userId = "Choose a person.";
  if (parsePercent(values.percent) === null) errors.percent = "Enter a whole number from 1 to 100.";
  if (!values.startDate) errors.startDate = "Choose the start date.";
  else if (!ISO_DAY.test(values.startDate)) errors.startDate = "Enter a valid date.";
  if (!values.untilFurtherNotice) {
    if (!values.endDate) errors.endDate = "Choose the end date, or tick Until further notice.";
    else if (!ISO_DAY.test(values.endDate)) errors.endDate = "Enter a valid date.";
    else if (values.startDate && values.endDate < values.startDate) errors.endDate = "The end date must be on or after the start date.";
  }
  if ((values.note ?? "").trim().length > ALLOCATION_NOTE_MAX) errors.note = `Use at most ${ALLOCATION_NOTE_MAX} characters.`;
  return errors;
};

const endDateOf = (values) => (values.untilFurtherNotice ? null : values.endDate || null);

// PUT body: all four fields every time (a missing end date or note clears it)
export const allocationUpdateRequest = (values) => ({
  percent: parsePercent(values.percent),
  startDate: values.startDate,
  endDate: endDateOf(values),
  note: (values.note ?? "").trim() || null,
});

// POST body: the person and, for a task allocation, the task
export const allocationRequest = (values, taskId = null) => ({
  userId: Number(values.userId),
  taskId: taskId ?? null,
  ...allocationUpdateRequest(values),
});

// the load check's query, or null while the window isn't complete enough to ask (the note doesn't matter to it)
export const allocationLoadParams = (values, { taskId = null, excludeAllocationId = null } = {}) => {
  const errors = validateAllocation({ ...values, note: "" }, { needsUser: true });
  if (Object.keys(errors).length > 0) return null;
  const endDate = endDateOf(values);
  return {
    userId: Number(values.userId),
    startDate: values.startDate,
    ...(endDate && { endDate }),
    percent: parsePercent(values.percent),
    ...(taskId != null && { taskId }),
    ...(excludeAllocationId != null && { excludeAllocationId }),
  };
};

// the total line (§7.3): { text: "This project 60% + other projects 50% = 110%", on: "on 19 Jan 2027" | "", over }.
// "on …" only when the period is longer than one day; `over` (above 100%) is highlighted, but saving stays allowed
export const allocationLoadLine = (load) => {
  if (!load) return null;
  const oneDay = load.endDate != null && load.endDate === load.startDate;
  return {
    text: `This project ${load.thisProject}% + other projects ${load.otherProjects}% = ${load.total}%`,
    on: !oneDay && load.peakDate ? `on ${allocationDate(load.peakDate)}` : "",
    over: load.total > 100,
  };
};

// a task-share warning in words (§4.2); `name` is the person's
export const allocationWarningText = (warning, name = "This person") => {
  const day = allocationDate(warning?.date);
  if (warning?.code === "NO_PROJECT_ALLOCATION") {
    return `${name} has no project allocation on ${day}. Task allocations are part of the project allocation.`;
  }
  if (warning?.code === "EXCEEDS_PROJECT_ALLOCATION") {
    return `${name}'s task allocations add up to ${warning.taskTotal}% on ${day}, but the project allocation is ${warning.projectPercent}%.`;
  }
  return "";
};

// ---- the Team capacity card ----

// { value, label, button } for the card (§7.1): everyone's count for managers, the caller's own share otherwise
export const teamCapacityText = (summary) => {
  if (!summary) return null;
  if (summary.scope === "ALL") {
    const count = summary.allocatedThisWeek ?? 0;
    return { value: String(count), label: `${count === 1 ? "person" : "people"} allocated this week`, button: "Allocations" };
  }
  return { value: `${summary.myAllocationThisWeek ?? 0}%`, label: "My allocation this week", button: "My allocations" };
};
