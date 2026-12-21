import { projectPath, projectTabPath } from "./project.js";
import { sprintPath } from "./sprint.js";
import { taskPath } from "./task.js";

// Where "open" sends the user ({ kind, workspaceId, projectId, taskId, sprintId } from POST /notifications/{id}/open),
// or null for NONE (an invitation or a security notice: there is nothing to open).
// The url takes the workspace slug; a workspace not in the list yet (e.g. just joined) uses its id,
// which WorkspaceAccessGuard redirects to the slug. `type` is the notification's: a MENTIONED about a project
// (not a task) is a mention in the project chat, so it opens the Chat tab. SPRINT is an ended sprint's page, which has
// its retro's button: a completed or cancelled sprint and everything about its retro, a mention on a card too. A
// started or overdue sprint is about the project and opens the Board (where Complete sprint is); a completed or
// cancelled one from before sprint ids opens the Sprints tab.
// TASK_UNBLOCKED (PMP-45, "PMP-15 is no longer blocked.") is about a task, so it opens that task like the others.
const PROJECT_TAB_BY_TYPE = {
  MENTIONED: "chat",
  SPRINT_STARTED: "board",
  SPRINT_OVERDUE: "board",
  SPRINT_COMPLETED: "sprints",
  SPRINT_CANCELLED: "sprints",
  // an allocation of the project (PMP-52) opens the Allocations page; one of a task (kind TASK) opens the task
  ALLOCATION_ADDED: "allocations",
  ALLOCATION_CHANGED: "allocations",
  ALLOCATION_REMOVED: "allocations",
  // a ready or failed handover package is on the closure page; a lifecycle change opens the project itself
  PROJECT_HANDOVER_READY: "closure",
  PROJECT_HANDOVER_FAILED: "closure",
  // a Slack channel stopped accepting messages, or only files (R28): what to do is in Settings > Integrations
  SLACK_NEEDS_RECONNECTING: "settings/integrations",
  SLACK_FILE_SYNC_NEEDS_ATTENTION: "settings/integrations",
};

// a merged pull request couldn't move a task to Done (blocked, or subtasks not done; integrations-docs §4.5). It has
// no actor, so it shows GitHub's mark; it is about a task, so it opens the task like the others
const GITHUB_TYPES = ["GITHUB_MOVE_SKIPPED"];
export const isGitHubNotification = (type) => GITHUB_TYPES.includes(type);

// a project was completed, archived, restored or reopened, or its handover package is ready / failed (PMP-186)
const LIFECYCLE_TYPES = ["PROJECT_LIFECYCLE_CHANGED", "PROJECT_HANDOVER_READY", "PROJECT_HANDOVER_FAILED"];
export const isProjectLifecycleNotification = (type) => LIFECYCLE_TYPES.includes(type);

const KINDS = ["TASK", "SPRINT", "PROJECT", "CHAT"];

export const notificationTargetPath = (target, workspaces = [], type = null) => {
  if (!KINDS.includes(target?.kind) || target.projectId == null) return null;
  const workspace = workspaces.find((w) => w.id === target.workspaceId) ?? { slug: String(target.workspaceId) };
  const project = { id: target.projectId };
  if (target.kind === "CHAT") {
    if (target.channelId == null || target.messageId == null) return null;
    const search = new URLSearchParams({ channelId: String(target.channelId), messageId: String(target.messageId) });
    return `${projectTabPath(workspace, project, "chat")}?${search}`;
  }
  if (target.kind === "TASK" && target.taskId != null) return taskPath(workspace, project, target.taskId);
  if (target.kind === "SPRINT" && target.sprintId != null) return sprintPath(workspace, project, target.sprintId);
  const tab = target.kind === "SPRINT" ? "sprints" : PROJECT_TAB_BY_TYPE[type];
  return tab ? projectTabPath(workspace, project, tab) : projectPath(workspace, project);
};

// "Mobile App · Acme", "Acme" for a workspace notification, "" for a security one (no workspace)
export const notificationWhere = (notification) =>
  [notification?.project?.name, notification?.workspace?.name].filter(Boolean).join(" · ");

const time = (notification) => Date.parse(notification.createdAt) || 0;

// one list from several (loaded pages, stream events), each id once, newest first like the backend
// (createdAt, then id). The first copy of an id wins, so pass the fresher list first
export const mergeNotifications = (...lists) => {
  const byId = new Map();
  for (const notification of lists.flat()) {
    if (!byId.has(notification.id)) byId.set(notification.id, notification);
  }
  return [...byId.values()].sort((a, b) => time(b) - time(a) || b.id - a.id);
};

// the PUT body for "Reset to defaults": every unlocked category with its defaults (locked ones can't change)
export const preferenceDefaults = (preferences) =>
  preferences
    .filter((p) => !p.locked)
    .map((p) => ({ category: p.category, inApp: p.defaultInApp, email: p.defaultEmail }));

export const preferencesAtDefaults = (preferences) =>
  preferences.every((p) => p.locked || (p.inApp === p.defaultInApp && p.email === p.defaultEmail));
