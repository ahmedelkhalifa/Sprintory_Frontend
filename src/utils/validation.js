import {
  ATTACHMENT_EXTENSIONS,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_FILES,
  MAX_ATTACHMENT_MB,
  fileExtension,
} from "./attachment.js";
import { TIME_ENTRY_MAX_MINUTES, TIME_NOTE_MAX, parseDuration } from "./timeLog.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateEmail = (email) => {
  if (!email.trim()) return "Email is required";
  if (!EMAIL_REGEX.test(email.trim())) return "Enter a valid email address";
  return "";
};

export const validatePassword = (password) => {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  return "";
};

// project names: required, at most 100 characters (projects-docs.md §2); spaces around it don't count
export const validateProjectName = (name) => {
  if (!name.trim()) return "Project name is required";
  if (name.trim().length > 100) return "Use at most 100 characters";
  return "";
};

// project keys (projects-docs.md §2): 2 to 10 letters or digits, starting with a letter; stored upper-case
export const PROJECT_KEY_MAX = 10;
export const validateProjectKey = (key) => {
  if (!key.trim()) return "Project key is required";
  if (!/^[A-Za-z][A-Za-z0-9]{1,9}$/.test(key.trim())) return "Use 2 to 10 letters or digits, starting with a letter";
  return "";
};

// keep only the fields that have an error
const onlyErrors = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

// the create-project form: { name, key } (the template always has a value, the description is optional)
export const validateNewProject = (values) =>
  onlyErrors({ name: validateProjectName(values.name), key: validateProjectKey(values.key) });

// a blank number field means "none" (no estimate, no capacity); otherwise 0 or more
const nonNegative = (value) => {
  if (value === "" || value == null) return "";
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? "" : "Enter a number of 0 or more";
};

export const TASK_TITLE_MAX = 255;
export const TASK_LABELS_MAX = 20;
export const TASK_LABEL_MAX = 50;

// a date input's value: "YYYY-MM-DD" (the backend takes years 0001–9999)
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// a task's start and due dates (backend schedule-docs §1): optional, but both or neither, and the due date on or after
// the start (the same day is fine). The error goes on the date that needs fixing. "YYYY-MM-DD" strings sort like dates
const taskDateErrors = (startDate, dueDate) => {
  const start = startDate ?? "";
  const due = dueDate ?? "";
  if (start && !ISO_DATE.test(start)) return { startDate: "Enter a valid date" };
  if (due && !ISO_DATE.test(due)) return { dueDate: "Enter a valid date" };
  if (start && !due) return { dueDate: "Set both dates or none" };
  if (due && !start) return { startDate: "Set both dates or none" };
  if (start && due < start) return { dueDate: "Due date must be on or after the start date" };
  return {};
};

// tasks (backend tasks-docs §1): title required, at most 255 characters; estimate story points, a whole number
// of 0 or more; at most 20 labels of at most 50 characters; start and due dates as a pair (taskDateErrors)
export const validateTask = (values) => {
  const title = (values.title ?? "").trim();
  const labels = values.labels ?? [];
  const estimate = nonNegative(values.estimate);
  return onlyErrors({
    ...taskDateErrors(values.startDate, values.dueDate),
    title: !title ? "Title is required" : title.length > TASK_TITLE_MAX ? `Use at most ${TASK_TITLE_MAX} characters` : "",
    estimate:
      estimate || (values.estimate !== "" && values.estimate != null && !Number.isInteger(Number(values.estimate)))
        ? "Enter a whole number of 0 or more"
        : "",
    labels:
      labels.length > TASK_LABELS_MAX
        ? `Use at most ${TASK_LABELS_MAX} labels`
        : labels.some((label) => label.length > TASK_LABEL_MAX)
          ? `Each label can have at most ${TASK_LABEL_MAX} characters`
          : "",
  });
};

// subtasks (backend tasks-docs §10): title required, at most 255 characters; the time is whole minutes, 1 or more,
// or empty for none (a subtask has no story points)
export const validateSubtask = (values) => {
  const title = (values.title ?? "").trim();
  const minutes = values.estimateMinutes;
  const blank = minutes === "" || minutes == null;
  return onlyErrors({
    title: !title ? "Title is required" : title.length > TASK_TITLE_MAX ? `Use at most ${TASK_TITLE_MAX} characters` : "",
    estimateMinutes:
      blank || (Number.isInteger(Number(minutes)) && Number(minutes) >= 1) ? "" : "Enter whole minutes, 1 or more",
  });
};

export const SPRINT_MAX_DAYS = 90;

// calendar days from one date input value ("2026-11-09") to another
const daysBetween = (from, to) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000;

const sprintEndError = (startDate, endDate, requireDates) => {
  if (!endDate) return requireDates || startDate ? "End date is required" : "";
  if (!startDate) return "";
  const days = daysBetween(startDate, endDate);
  if (days <= 0) return "End date must be after the start date";
  // both dates count, so day 1 to day 90 is the longest
  return days > SPRINT_MAX_DAYS - 1 ? `A sprint can be at most ${SPRINT_MAX_DAYS} days` : "";
};

// sprints (backend sprints-docs §1–2): dates are optional while planning but come in pairs, and are required to
// start one (`requireDates`); the end is after the start, at most 90 days in all. Capacity is whole points, 0 or more
export const validateSprint = (values, { requireDates = false } = {}) => {
  const { startDate, endDate, capacity } = values;
  const blankCapacity = capacity === "" || capacity == null;
  return onlyErrors({
    name: (values.name ?? "").trim().length > 100 ? "Use at most 100 characters" : "",
    capacity:
      blankCapacity || (nonNegative(capacity) === "" && Number.isInteger(Number(capacity)))
        ? ""
        : "Enter a whole number of 0 or more",
    startDate: !startDate && (requireDates || endDate) ? "Start date is required" : "",
    endDate: sprintEndError(startDate, endDate, requireDates),
  });
};

// ending a sprint (PMP-41): the close note and the cancel reason are at most 1000 characters
export const SPRINT_TEXT_MAX = 1000;

// our own text for each field of the Complete / Cancel sprint windows; the backend's fieldErrors are validator defaults
// ("must not be blank"), so they're shown as these instead (fieldErrorsAs)
export const SPRINT_END_FIELD_TEXTS = {
  goalAchieved: "Choose whether the sprint goal was achieved",
  goalNote: `Use at most ${SPRINT_TEXT_MAX} characters`,
  reason: `Enter a reason of at most ${SPRINT_TEXT_MAX} characters`,
};

const tooLong = (text) => ((text ?? "").trim().length > SPRINT_TEXT_MAX ? `Use at most ${SPRINT_TEXT_MAX} characters` : "");

// completing: the goal answer (Yes / Partially / No) is required, the note optional
export const validateCompleteSprint = ({ goalAchieved, goalNote }) =>
  onlyErrors({ goalAchieved: goalAchieved ? "" : SPRINT_END_FIELD_TEXTS.goalAchieved, goalNote: tooLong(goalNote) });

// cancelling: a reason is required
export const validateCancelSprint = ({ reason }) =>
  onlyErrors({ reason: (reason ?? "").trim() ? tooLong(reason) : "Enter a reason" });

// a backend `fieldErrors` object with our own text (`texts`) for every field it names
export const fieldErrorsAs = (fieldErrors, texts) =>
  Object.fromEntries(Object.entries(fieldErrors ?? {}).map(([field, message]) => [field, texts[field] ?? message]));

// board columns (backend board-docs §1): a name of 1–100 characters, unique on the board ignoring case.
// `columns` are the board's, `columnId` the one being edited (null when adding)
export const validateBoardColumn = (values, columns, columnId = null) => {
  const name = (values.name ?? "").trim();
  const taken = columns.some((column) => column.id !== columnId && column.name.trim().toLowerCase() === name.toLowerCase());
  return onlyErrors({
    name: !name
      ? "Column name is required"
      : name.length > 100
        ? "Use at most 100 characters"
        : taken
          ? "Another column already has this name"
          : "",
  });
};

// a WIP limit: a whole number of 1 or more (no limit is "Remove WIP limit", not an empty field)
export const WIP_LIMIT_MAX = 999;
export const validateWipLimit = (value) => {
  const text = String(value ?? "").trim();
  return /^\d+$/.test(text) && Number(text) >= 1 && Number(text) <= WIP_LIMIT_MAX
    ? ""
    : `Enter a whole number from 1 to ${WIP_LIMIT_MAX}`;
};

const durationError = (text) => {
  const value = (text ?? "").trim();
  if (!value) return "Enter the time you spent";
  // a bare number could be hours or minutes, so it needs its unit
  if (/^\d+(\.\d+)?$/.test(value)) return "Add a unit: 90m or 1.5h";
  const minutes = parseDuration(value);
  if (minutes === null) return "Use a time like 1h 30m, 90m or 1.5h";
  if (Number.isNaN(minutes)) return "Use whole minutes: this isn't a whole number of minutes";
  if (minutes < 1) return "Log at least 1 minute";
  return minutes > TIME_ENTRY_MAX_MINUTES ? "One entry can be at most 24h" : "";
};

// a real calendar day written as a date input writes it ("2026-11-28"; not "2026-02-30")
const isIsoDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

// logging time (backend time-logging-docs §1, §3): a duration of 1 minute to 24h, a work day that isn't after
// `today` (the user's own, localIsoDate) and a note of at most 500 characters. The daily 24h total is the backend's.
// The backend checks the same rules again, answering one INVALID_TIME_ENTRY message (no fieldErrors)
export const validateTimeEntry = (values, today) => {
  const workDate = values.workDate ?? "";
  return onlyErrors({
    duration: durationError(values.duration),
    workDate: !workDate
      ? "Choose the day you worked"
      : !isIsoDate(workDate)
        ? "Enter a valid date"
        : workDate > today
          ? "The date can't be in the future"
          : "",
    note: (values.note ?? "").trim().length > TIME_NOTE_MAX ? `Use at most ${TIME_NOTE_MAX} characters` : "",
  });
};

const attachmentsError = (files) => {
  if (files.length === 0) return "Choose at least one file to upload.";
  if (files.length > MAX_ATTACHMENT_FILES) return `You can upload at most ${MAX_ATTACHMENT_FILES} files at once.`;
  for (const file of files) {
    if (!ATTACHMENT_EXTENSIONS.includes(fileExtension(file.name))) return `${file.name}: this file type is not allowed.`;
    if (file.size === 0) return `${file.name} is empty.`;
    if (file.size > MAX_ATTACHMENT_BYTES) return `${file.name}: file too large (max ${MAX_ATTACHMENT_MB} MB).`;
  }
  return "";
};

// files picked for a task (backend attachments-docs §3.1). One bad file stops them all, as it does on the backend
export const validateAttachments = (files) => onlyErrors({ files: attachmentsError(files) });

// Returns { field: message } for every invalid field (empty object = valid)
export const validateRegister = (values) =>
  onlyErrors({
    firstName: values.firstName.trim() ? "" : "First name is required",
    lastName: values.lastName.trim() ? "" : "Last name is required",
    email: validateEmail(values.email),
    password: validatePassword(values.password),
  });

// no length rule on login: the backend decides if the password is right,
// and the form shouldn't hint at the password policy
export const validateLogin = (values) =>
  onlyErrors({
    email: validateEmail(values.email),
    password: values.password ? "" : "Password is required",
  });

// keys match the backend's ResetPasswordRequest, so server fieldErrors land on the same fields
export const validateResetPassword = (values) =>
  onlyErrors({
    newPassword: validatePassword(values.newPassword),
    confirmPassword: values.confirmPassword === values.newPassword ? "" : "Passwords don't match",
  });
