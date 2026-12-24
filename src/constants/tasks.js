import BookmarkBorderOutlinedIcon from "@mui/icons-material/BookmarkBorderOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import BugReportOutlinedIcon from "@mui/icons-material/BugReportOutlined";
import KeyboardDoubleArrowUpIcon from "@mui/icons-material/KeyboardDoubleArrowUp";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import DragHandleIcon from "@mui/icons-material/DragHandle";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardDoubleArrowDownIcon from "@mui/icons-material/KeyboardDoubleArrowDown";

// Task values as the backend sends them (backend docs/tasks-docs.md).
// Sprint values are still ASSUMED until the backend has sprints (R14/R15): see docs/features/task-management.md

export const TASK_TYPES = {
  STORY: { value: "STORY", label: "Story", Icon: BookmarkBorderOutlinedIcon, tone: "success.main" },
  TASK: { value: "TASK", label: "Task", Icon: CheckBoxOutlinedIcon, tone: "info.main" },
  BUG: { value: "BUG", label: "Bug", Icon: BugReportOutlinedIcon, tone: "error.main" },
};

// a label only: the real ranking is the task's place in the backlog
export const TASK_PRIORITIES = {
  HIGHEST: { value: "HIGHEST", label: "Highest", Icon: KeyboardDoubleArrowUpIcon, tone: "error.main" },
  HIGH: { value: "HIGH", label: "High", Icon: KeyboardArrowUpIcon, tone: "warning.main" },
  MEDIUM: { value: "MEDIUM", label: "Medium", Icon: DragHandleIcon, tone: "info.main" },
  LOW: { value: "LOW", label: "Low", Icon: KeyboardArrowDownIcon, tone: "text.secondary" },
  LOWEST: { value: "LOWEST", label: "Lowest", Icon: KeyboardDoubleArrowDownIcon, tone: "text.disabled" },
};

// a task's status is a board column; its stage is the column's category (R16), which picks the chip color.
// Also the categories a column can have
// `bar`: the stage's fill in count bars (StageBar, the project stats), where to do stays lighter than its text
export const TASK_STAGES = {
  TODO: { value: "TODO", label: "To do", tone: "text.secondary", bar: "text.disabled" },
  IN_PROGRESS: { value: "IN_PROGRESS", label: "In progress", tone: "info.main", bar: "info.main" },
  DONE: { value: "DONE", label: "Done", tone: "success.main", bar: "success.main" },
};

export const SPRINT_STATUS = {
  PLANNED: { value: "PLANNED", label: "Planned", tone: "text.secondary" },
  ACTIVE: { value: "ACTIVE", label: "Active", tone: "success.main" },
  COMPLETED: { value: "COMPLETED", label: "Completed", tone: "primary.main" },
  CANCELLED: { value: "CANCELLED", label: "Cancelled", tone: "error.main" },
};

// what to tell the user when a change is refused, by error code
export const TASK_ERROR_MESSAGES = {
  ACCESS_DENIED: "You don't have permission to do this.",
  RESOURCE_NOT_FOUND: "This task or sprint no longer exists, or you no longer have access to it.",
  WORKSPACE_ARCHIVED: "This workspace is archived. Restore it to make changes.",
  SPRINT_ALREADY_ACTIVE: "Another sprint is already active. Complete it before starting this one.",
  // every place that moves a task asks to confirm instead (OpenSubtasksDialog); this is only a fallback
  OPEN_SUBTASKS_CONFIRMATION_REQUIRED: "This task still has open subtasks.",
  // not a taken name here: the backend says why ("Tasks from an ended sprint cannot be moved.", "Project is read-only.")
  CONFLICT: null,
};

// the same for one attachment, where a 404 is about the file
export const ATTACHMENT_ERROR_MESSAGES = {
  ...TASK_ERROR_MESSAGES,
  RESOURCE_NOT_FOUND: "This file no longer exists, or you no longer have access to it.",
};

// the same for project files (project-files-docs §5): the backend's own texts say which file, sprint or task, and why
export const PROJECT_FILE_ERROR_MESSAGES = {
  ...TASK_ERROR_MESSAGES,
  RESOURCE_NOT_FOUND: null,
  BAD_REQUEST: null,
};

// the same for changes to the board's columns
export const COLUMN_ERROR_MESSAGES = {
  ...TASK_ERROR_MESSAGES,
  RESOURCE_NOT_FOUND: "This project no longer exists, or you no longer have access to it.",
};
export const MILESTONE_STATUS = {
  EMPTY: { value: "EMPTY", label: "No tasks yet", tone: "text.secondary" },
  UPCOMING: { value: "UPCOMING", label: "Upcoming", tone: "text.secondary" },
  OVERDUE: { value: "OVERDUE", label: "Overdue", tone: "error.main" },
  REACHED: { value: "REACHED", label: "Reached", tone: "success.main" },
};

export const MILESTONE_ERROR_MESSAGES = {
  ...TASK_ERROR_MESSAGES,
  RESOURCE_NOT_FOUND: "Milestone not found.",
  MILESTONE_NAME_TAKEN: "A milestone with this name already exists in this project.",
  MILESTONE_LIMIT_REACHED: "A project can have at most 50 milestones.",
};
