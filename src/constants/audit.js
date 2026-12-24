// Audit log values as the backend sends them (audit-log-docs.md, see docs/features/collaboration-and-notifications.md)

export const AUDIT_AREAS = {
  WORKSPACE: "Workspace",
  TEAM: "Teams",
  PROJECT: "Projects",
  TASK: "Tasks",
  SECURITY: "Security",
};

// every logged action with its area and the label shown in the table and the filter.
// The order is the order of the filter's list (grouped by area)
export const AUDIT_ACTIONS = {
  WORKSPACE_RENAMED: { area: "WORKSPACE", label: "Workspace renamed" },
  MEMBER_INVITED: { area: "WORKSPACE", label: "Member invited" },
  MEMBER_JOINED: { area: "WORKSPACE", label: "Member joined" },
  MEMBER_REMOVED: { area: "WORKSPACE", label: "Member removed" },
  MEMBER_LEFT: { area: "WORKSPACE", label: "Member left" },
  WORKSPACE_ROLE_CHANGED: { area: "WORKSPACE", label: "Workspace role changed" },
  AI_SETTINGS_UPDATED: { area: "WORKSPACE", label: "Rin settings changed" },
  WORKSPACE_ARCHIVED: { area: "WORKSPACE", label: "Workspace archived" },
  WORKSPACE_RESTORED: { area: "WORKSPACE", label: "Workspace restored" },
  TEAM_CREATED: { area: "TEAM", label: "Team created" },
  TEAM_RENAMED: { area: "TEAM", label: "Team renamed" },
  TEAM_DELETED: { area: "TEAM", label: "Team deleted" },
  TEAM_MEMBER_ADDED: { area: "TEAM", label: "Team member added" },
  TEAM_MEMBER_REMOVED: { area: "TEAM", label: "Team member removed" },
  PROJECT_CREATED: { area: "PROJECT", label: "Project created" },
  PROJECT_SETTINGS_CHANGED: { area: "PROJECT", label: "Project settings changed" },
  PROJECT_LIFECYCLE_CHANGED: { area: "PROJECT", label: "Project status changed" },
  PROJECT_MEMBER_ADDED: { area: "PROJECT", label: "Project member added" },
  PROJECT_MEMBER_REMOVED: { area: "PROJECT", label: "Project member removed" },
  PROJECT_ROLES_CHANGED: { area: "PROJECT", label: "Project roles changed" },
  SPRINT_STARTED: { area: "PROJECT", label: "Sprint started" },
  SPRINT_COMPLETED: { area: "PROJECT", label: "Sprint completed" },
  SPRINT_CANCELLED: { area: "PROJECT", label: "Sprint cancelled" },
  SPRINT_DELETED: { area: "PROJECT", label: "Sprint deleted" },
  RETRO_CLOSED: { area: "PROJECT", label: "Retrospective closed" },
  MILESTONE_CREATED: { area: "PROJECT", label: "Milestone created" },
  MILESTONE_UPDATED: { area: "PROJECT", label: "Milestone updated" },
  MILESTONE_DELETED: { area: "PROJECT", label: "Milestone deleted" },
  MILESTONE_RESTORED: { area: "PROJECT", label: "Milestone restored" },
  ALLOCATION_CREATED: { area: "PROJECT", label: "Allocation created" },
  ALLOCATION_UPDATED: { area: "PROJECT", label: "Allocation updated" },
  ALLOCATION_DELETED: { area: "PROJECT", label: "Allocation deleted" },
  GITHUB_REPOSITORY_CONNECTED: { area: "PROJECT", label: "GitHub repository connected" },
  GITHUB_REPOSITORY_DISCONNECTED: { area: "PROJECT", label: "GitHub repository disconnected" },
  GITHUB_AUTO_MOVE_CHANGED: { area: "PROJECT", label: "GitHub auto-move changed" },
  GITHUB_BRANCH_COMMITS_CHANGED: { area: "PROJECT", label: "GitHub branch commits changed" },
  SLACK_CHANNEL_CONNECTED: { area: "PROJECT", label: "Slack channel connected" },
  SLACK_CHANNEL_DISCONNECTED: { area: "PROJECT", label: "Slack channel disconnected" },
  SLACK_SWITCHES_CHANGED: { area: "PROJECT", label: "Slack updates changed" },
  PROJECT_FILE_DELETED: { area: "PROJECT", label: "Project file deleted" },
  BOARD_COLUMN_DELETED: { area: "PROJECT", label: "Board column deleted" },
  JIRA_IMPORTED: { area: "PROJECT", label: "Jira import" },
  TASK_DELETED: { area: "TASK", label: "Task deleted" },
  TASK_RESTORED: { area: "TASK", label: "Task restored" },
  PASSWORD_RESET: { area: "SECURITY", label: "Password reset" },
  LOGIN_FAILED_REPEATED: { area: "SECURITY", label: "Repeated failed logins" },
};

// the filter's options grouped by area: [{ area: "PROJECT", label: "Projects", actions: ["PROJECT_CREATED", ...] }]
export const AUDIT_ACTION_GROUPS = Object.keys(AUDIT_AREAS).map((area) => ({
  area,
  label: AUDIT_AREAS[area],
  actions: Object.keys(AUDIT_ACTIONS).filter((code) => AUDIT_ACTIONS[code].area === area),
}));

export const AUDIT_PAGE_SIZE = 20;

// labels for the `field` of a change; any other field is shown readable from its name
export const AUDIT_FIELD_LABELS = {
  name: "Name",
  key: "Key",
  template: "Template",
  description: "Description",
  role: "Role",
  roles: "Roles",
  repository: "Repository",
  autoMove: "Auto-move on merge",
  branchCommits: "Link branch commits",
  // a Slack channel's switches (R28), one value with all of them; file sync isn't an update, so not "Updates posted"
  switches: "Sent to Slack",
  team: "Team",
  viaTeam: "Via team",
  failedAttempts: "Failed attempts",
  // allocations (PMP-52)
  percent: "Percent",
  startDate: "Start date",
  endDate: "End date",
  note: "Note",
  // project lifecycle (PMP-63): the new state and the archive reason
  status: "Status",
  reason: "Reason",
  archiveReason: "Reason",
  task: "Task",
  // assistant settings (PMP-196): null limit = the server maximum
  enabled: "Rin",
  monthlyTokenLimit: "Monthly token limit",
  // sprints (PMP-41, and their start since 22 Dec 2026)
  committedPoints: "Committed points",
  completedPoints: "Points done",
  unfinishedPoints: "Points not done",
  goalAchieved: "Goal achieved",
  carriedOver: "Carried over",
  // a deleted board column and where its tasks went
  column: "Column",
  tasksMovedTo: "Tasks moved to",
  tasksMoved: "Tasks moved",
  // a Jira import's counts
  tasks: "Tasks",
  subtasks: "Subtasks",
  sprints: "Sprints",
  comments: "Comments",
};

// the backend never stores secrets, so none can come back; a change of a field that looks like one is dropped
// anyway, so a mistake on the server can't reach the screen (story: no passwords, tokens or links in entries)
export const SENSITIVE_FIELD = /pass(word)?|token|secret|credential|hash|link/i;
// fields the pattern would drop by their name but that hold no secret: the assistant's monthly token *limit* is a number
export const SAFE_FIELDS = new Set(["monthlyTokenLimit"]);
