// Project values as the backend sends them (projects-docs.md, roles-docs.md)

export const TEMPLATES = {
  SCRUM: { value: "SCRUM", label: "Scrum", description: "Sprints, backlog and roles like Scrum Master and Product Owner." },
  KANBAN: { value: "KANBAN", label: "Kanban", description: "A continuous flow of work on a board, without sprints." },
};

// the only three project states (PMP-63 / PMP-186): ACTIVE is editable, COMPLETED and ARCHIVED are read-only
export const PROJECT_STATUS = {
  ACTIVE: "ACTIVE",
  COMPLETED: "COMPLETED",
  ARCHIVED: "ARCHIVED",
};

// how each state is shown (a tag next to the project's name)
export const PROJECT_STATUS_LABEL = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
};

// what to do with the open tasks when a project is completed (POST /projects/{id}/complete, `openTasks`)
export const OPEN_TASKS = {
  LEAVE_OPEN: "LEAVE_OPEN",
  CLOSE_AS_WONT_DO: "CLOSE_AS_WONT_DO",
};

// the closure summary's own words for the choice above
export const OPEN_TASKS_LABEL = {
  LEAVE_OPEN: "Left open (not delivered)",
  CLOSE_AS_WONT_DO: "Closed as Won't do",
};

// backend limits (PMP186 lifecycle docs): free text, plain
export const LESSONS_LEARNED_MAX = 10000;
export const ARCHIVE_REASON_MAX = 1000;

// the exact texts the backend sends for the two lifecycle conflicts (409): the read-only one makes the page load the
// project again, the sprint one is shown as it is
export const PROJECT_READ_ONLY_MESSAGE = "Project is read-only.";
export const ACTIVE_SPRINT_MESSAGE = "Complete the active sprint first.";

// what to tell the user when a change to a project is refused, by error code (projects-docs.md §4, roles-docs.md §5)
export const PROJECT_ERROR_MESSAGES = {
  ACCESS_DENIED: "You don't have permission to do this.",
  RESOURCE_NOT_FOUND: "This project no longer exists, or you no longer have access to it.",
  WORKSPACE_ARCHIVED: "This workspace is archived. Restore it to make changes.",
  // the backend's own text for a 409: "Complete the active sprint first.", "Project is read-only.", a competing job, ...
  CONFLICT: null,
  LAST_PROJECT_MANAGER: "A project must have at least one Project Manager. Make someone else Project Manager first.",
};

// every project role the API sends, in the order the role picker lists them
export const PROJECT_ROLES = {
  PROJECT_MANAGER: "PROJECT_MANAGER",
  PRODUCT_OWNER: "PRODUCT_OWNER",
  SCRUM_MASTER: "SCRUM_MASTER",
  MEMBER: "MEMBER",
  VIEWER: "VIEWER",
};

// the template decides which roles a project offers (roles-docs.md §1)
export const PROJECT_ROLES_BY_TEMPLATE = {
  SCRUM: [
    PROJECT_ROLES.PROJECT_MANAGER,
    PROJECT_ROLES.PRODUCT_OWNER,
    PROJECT_ROLES.SCRUM_MASTER,
    PROJECT_ROLES.MEMBER,
    PROJECT_ROLES.VIEWER,
  ],
  KANBAN: [PROJECT_ROLES.PROJECT_MANAGER, PROJECT_ROLES.MEMBER, PROJECT_ROLES.VIEWER],
};

// one line per role for the role picker
export const PROJECT_ROLE_DESCRIPTIONS = {
  PROJECT_MANAGER: "Manages settings, members, roles, integrations and archiving. Can also work on tasks.",
  PRODUCT_OWNER: "Owns and orders the product backlog. Can also work on tasks.",
  SCRUM_MASTER: "Starts and closes sprints and runs Scrum events. Can also work on tasks.",
  MEMBER: "Creates and works on tasks, comments and logs time.",
  VIEWER: "Read-only access. Can't be combined with other roles.",
};

// the texts the spec asks for when a role change is refused
export const ROLE_MESSAGES = {
  EMPTY: "A member must have at least one role.",
  VIEWER_EXCLUSIVE: "Viewer can't be combined with other roles.",
};

// every project permission the backend has (ProjectPermission, matrix: roles-docs.md §2).
// hide controls by permission, not by role; the caller's set comes on the project response.
export const PERMISSIONS = {
  VIEW_PROJECT: "VIEW_PROJECT", // the project and its member list
  VIEW_WORK: "VIEW_WORK", // tasks, comments, sprints, reports (a non-member workspace admin lacks it)
  EDIT_SETTINGS: "EDIT_SETTINGS", // name and description (story 8)
  ARCHIVE_PROJECT: "ARCHIVE_PROJECT", // complete, reopen, archive, restore and (with membership) the handover export (PMP-63)
  MANAGE_MEMBERS: "MANAGE_MEMBERS", // add people / a team, remove people
  MANAGE_ROLES: "MANAGE_ROLES", // change members' project roles
  CONFIGURE_BOARD: "CONFIGURE_BOARD", // board columns and WIP limits (R16)
  MANAGE_BACKLOG: "MANAGE_BACKLOG", // order and prioritize the backlog (R13)
  MANAGE_SPRINTS: "MANAGE_SPRINTS", // plan, start and close sprints (R14, R15)
  CANCEL_SPRINTS: "CANCEL_SPRINTS", // cancel the active sprint (PMP-41): Product Owner, Project Manager, not the SM
  RETRO_MANAGE: "RETRO_MANAGE", // open and close a retrospective, create its actions, delete any card (PMP-44: SM, PO, PM)
  RETRO_CONTRIBUTE: "RETRO_CONTRIBUTE", // write cards and vote in a retrospective (everyone but Viewers)
  EDIT_TASKS: "EDIT_TASKS", // create, edit and delete tasks (story 9)
  COMMENT: "COMMENT", // comment on tasks (R10) and write in the project chat
  MODERATE_COMMENTS: "MODERATE_COMMENTS", // delete anyone's comment or chat message (the Project Manager)
  LOG_TIME: "LOG_TIME", // log time on tasks (R19)
  TIME_VIEW_ALL: "TIME_VIEW_ALL", // read everyone's time entries of the project (PMP-50: Project Manager, Product Owner, Scrum Master)
  EDIT_CHARTER: "EDIT_CHARTER", // goals, scope and stakeholders of the charter (PMP-116: Project Manager, Scrum Product Owner)
  DEPENDENCY_MANAGE: "DEPENDENCY_MANAGE", // add and remove task dependencies (PMP-45: every role but Viewer)
  ALLOCATION_MANAGE: "ALLOCATION_MANAGE", // allocate people, edit and delete allocations (PMP-52: Project Manager, workspace admin)
  ALLOCATION_VIEW_ALL: "ALLOCATION_VIEW_ALL", // see every allocation of the project (PM, Product Owner, Scrum Master)
  ALLOCATION_VIEW_OWN: "ALLOCATION_VIEW_OWN", // see your own allocations; only holders can be allocated (not Viewers)
  MILESTONE_MANAGE: "MILESTONE_MANAGE", // create, edit, delete, restore milestones (PMP-46: PM, PO)
  MILESTONE_LINK: "MILESTONE_LINK", // link and unlink tasks to milestones (PMP-46: all roles except Viewer)
  INTEGRATION_MANAGE: "INTEGRATION_MANAGE", // connect / disconnect GitHub repositories and Slack channels, their switches (R28: PM, every workspace admin)
  CALENDAR_FEED: "CALENDAR_FEED", // create, regenerate, delete your own iCal feed of the project (PMP-59: all roles except Viewer)
};
