import {
  PROJECT_READ_ONLY_MESSAGE,
  PROJECT_ROLES,
  PROJECT_ROLES_BY_TEMPLATE,
  PROJECT_STATUS,
  ROLE_MESSAGES,
} from "../constants/projects.js";
import { MILESTONES_SECTION_ID } from "./milestone.js";
import { parseWorkspaceId, workspacePath } from "./workspace.js";

export const PROJECT_ROLE_LABEL = {
  PROJECT_MANAGER: "Project Manager",
  PRODUCT_OWNER: "Product Owner",
  SCRUM_MASTER: "Scrum Master",
  MEMBER: "Member",
  VIEWER: "Viewer",
};

// MEMBER is one API value with two names: "Developer" in Scrum projects, "Member" in Kanban
export const projectRoleLabel = (role, template) =>
  role === "MEMBER" && template === "SCRUM" ? "Developer" : (PROJECT_ROLE_LABEL[role] ?? role);

// the roles a project of this template offers, in picker order; empty for an unknown template
export const projectRoleOptions = (template) => PROJECT_ROLES_BY_TEMPLATE[template] ?? [];

// keeps only roles the template offers, in picker order (the order the API may send them in is not stable)
export const sortProjectRoles = (roles, template) => projectRoleOptions(template).filter((role) => roles.includes(role));

// ticks or unticks one role in the picker. Viewer is exclusive: ticking it clears the others, ticking another
// role clears Viewer. Unticking the last role returns an empty list; the caller refuses that (validateProjectRoles)
export const toggleProjectRole = (current, role, template) => {
  if (current.includes(role)) return sortProjectRoles(current.filter((r) => r !== role), template);
  if (role === PROJECT_ROLES.VIEWER) return [PROJECT_ROLES.VIEWER];
  return sortProjectRoles([...current.filter((r) => r !== PROJECT_ROLES.VIEWER), role], template);
};

// "" when the set may be sent, otherwise the text to show. The backend checks the same rules
// (INVALID_PROJECT_ROLES); this only saves a request
export const validateProjectRoles = (roles, template) => {
  if (roles.length === 0) return ROLE_MESSAGES.EMPTY;
  if (roles.includes(PROJECT_ROLES.VIEWER) && roles.length > 1) return ROLE_MESSAGES.VIEWER_EXCLUSIVE;
  const offered = projectRoleOptions(template);
  const unavailable = roles.find((role) => !offered.includes(role));
  return unavailable ? `${projectRoleLabel(unavailable, template)} is not available in this project.` : "";
};

// same roles, whatever the order
export const sameRoles = (a, b) => a.length === b.length && a.every((role) => b.includes(role));

export const isProjectManager = (member) => Boolean(member?.roles?.includes("PROJECT_MANAGER"));

// every ProjectResponse carries the caller's own permissions; check those, never role names.
// hiding a control is only for usability: the backend refuses the request either way
export const can = (project, permission) => Boolean(project?.permissions?.includes(permission));

// a project response without a status counts as active (older responses)
export const projectStatus = (project) => project?.status ?? PROJECT_STATUS.ACTIVE;

export const isProjectActive = (project) => projectStatus(project) === PROJECT_STATUS.ACTIVE;

export const isProjectArchived = (project) => project?.status === PROJECT_STATUS.ARCHIVED;

export const isProjectCompleted = (project) => project?.status === PROJECT_STATUS.COMPLETED;

// The response's `readOnly`: true when the project isn't active or its workspace is archived (PMP-63). Everything
// that changes work or settings is off then; it doesn't replace the caller's permissions. Falls back to the status for
// a response that doesn't carry it yet
export const isProjectReadOnly = (project) => project?.readOnly ?? !isProjectActive(project);

// a completed or archived project was closed, so it has (or had) a closure summary: only an archive of a project
// that was ACTIVE has none
export const hasClosureSummary = (project) =>
  isProjectCompleted(project) || (isProjectArchived(project) && project.archivedFrom === PROJECT_STATUS.COMPLETED);

// the state a restore returns to (`archivedFrom`; ACTIVE for old archives without one)
export const restoreTarget = (project) =>
  project?.archivedFrom === PROJECT_STATUS.COMPLETED ? PROJECT_STATUS.COMPLETED : PROJECT_STATUS.ACTIVE;

// the 409 a write gets in a completed or archived project (the exact text the backend documents)
export const isProjectReadOnlyError = (err) =>
  err?.response?.status === 409 && err.response.data?.message === PROJECT_READ_ONLY_MESSAGE;

// a key suggested from the name while the user hasn't typed one: "Mobile App" -> "MA", "Website" -> "WEB".
// only letters and digits count; the key must start with a letter, so leading digits are dropped.
// "" when nothing usable is left (the field then stays empty for the user to fill)
export const suggestProjectKey = (name) => {
  const words = name
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
  const raw = words.length > 1 ? words.map((word) => word[0]).join("") : (words[0] ?? "").slice(0, 3);
  const key = raw.replace(/^[0-9]+/, "").slice(0, 10);
  return key.length >= 2 ? key : "";
};

// same rule as workspace ids: only positive whole numbers
export const parseProjectId = parseWorkspaceId;

// a project response only has its workspaceId, so the workspace (for its slug) is passed separately
export const projectsPath = (workspace) => `${workspacePath(workspace)}/projects`;

export const projectPath = (workspace, project) => `${projectsPath(workspace)}/${project.id}`;

// each project tab has its own url so a refresh or a shared link opens it; Overview is the project url itself
export const projectTabPath = (workspace, project, tab) =>
  tab === "overview" ? projectPath(workspace, project) : `${projectPath(workspace, project)}/${tab}`;

// a section of the Settings tab (general / people / board / archive); General is the tab's own url
export const projectSettingsPath = (workspace, project, section = "general") => {
  const settings = projectTabPath(workspace, project, "settings");
  return section === "general" ? settings : `${settings}/${section}`;
};

// the tab in a url under `basePath` (the project's path): the segment right after it, Overview when there is none
export const projectTabOf = (pathname, basePath) => pathname.slice(basePath.length).split("/")[1] || "overview";
export const milestonePath = (workspace, project, milestoneId) =>
    `${projectPath(workspace, project)}/milestones/${milestoneId}`;

// the closure summary page of a completed project
export const closurePath = (workspace, project) => `${projectPath(workspace, project)}/closure`;

// the Overview's Milestones section, which scrolls into view when the url ends with its id (ProjectMilestonesSection)
export const projectMilestonesPath = (workspace, project) => `${projectPath(workspace, project)}#${MILESTONES_SECTION_ID}`;
