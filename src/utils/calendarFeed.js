// iCal calendar feeds (R28, PMP-59, backend integrations-docs.md §5-7): pure helpers for the Calendar feeds settings.
// A feed's URL is answered once (create / regenerate); the page shows it and never stores it.
import { PERMISSIONS } from "../constants/projects.js";
import { isWorkspaceArchived } from "./workspace.js";

export const CALENDAR_TEXTS = {
  private: "Keep this link private. Anyone with it can see these dates.",
  howTo:
    "Add it in Google Calendar under Other calendars > From URL. Calendar apps refresh it on their own schedule, which can take several hours.",
  once: "This link is shown only once. To see it again, regenerate it (the old link stops working).",
  regenerate: "The current link will stop working everywhere you added it. Continue?",
  remove: "The link will stop working everywhere you added it.",
};

// a project the caller may create a feed for: CALENDAR_FEED (every role but Viewer), an ACTIVE project in an
// active workspace (§5.3: otherwise 409)
export const canCreateProjectFeed = (project, workspace) =>
  Boolean(project?.permissions?.includes(PERMISSIONS.CALENDAR_FEED))
  && (project.status ?? "ACTIVE") === "ACTIVE"
  && !isWorkspaceArchived(workspace);

// the Project feeds rows: every project the caller can create a feed for, plus every project they already have a feed
// of (it can still be deleted, also once the project became read-only). `projects` are [{ project, workspace }],
// `feeds` the `projects` of GET /calendar-feeds. Sorted by project name ignoring case, like the backend.
export const projectFeedRows = (projects = [], feeds = []) => {
  const byId = new Map();
  for (const { project, workspace } of projects) {
    byId.set(project.id, {
      projectId: project.id,
      name: project.name,
      key: project.key,
      workspaceName: workspace?.name ?? "",
      canCreate: canCreateProjectFeed(project, workspace),
      createdAt: null,
    });
  }
  for (const feed of feeds) {
    const row = byId.get(feed.projectId);
    if (row) row.createdAt = feed.createdAt;
    else {
      byId.set(feed.projectId, {
        projectId: feed.projectId,
        name: feed.projectName,
        key: feed.projectKey,
        workspaceName: "",
        canCreate: false,
        createdAt: feed.createdAt,
      });
    }
  }
  return [...byId.values()]
    .filter((row) => row.canCreate || row.createdAt)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.projectId - b.projectId);
};
