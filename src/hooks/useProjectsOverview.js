import { useEffect, useState } from "react";
import { listProjectMembers, listProjects } from "../api/projectsApi";
import { PROJECT_STATUS } from "../constants/projects";
import { useAsync } from "./useAsync";

/**
 * How many projects each tab has: { all, active, completed, archived } (or null while loading).
 * Asks for one item per tab and reads the total; pass `version` to count again after a change. `all` is what the list
 * shows without a filter (active and completed), or with the archived ones too when `showArchived` is on.
 */
export const useProjectTabCounts = (workspaceId, version, showArchived = false) => {
  const count = (params, signal) =>
    listProjects(workspaceId, { size: 1, ...params }, signal).then((page) => page.totalElements);
  const { data } = useAsync(
    async (signal) => {
      const [all, active, completed, archived] = await Promise.all([
        count(showArchived ? { showArchived: true } : {}, signal),
        count({ status: PROJECT_STATUS.ACTIVE }, signal),
        count({ status: PROJECT_STATUS.COMPLETED }, signal),
        count({ status: PROJECT_STATUS.ARCHIVED }, signal),
      ]);
      return { all, active, completed, archived };
    },
    [workspaceId, version, showArchived],
    { enabled: Boolean(workspaceId) },
  );
  return data;
};

/**
 * A few members of each project in the table, for the avatar stack: { [projectId]: { members, total } }.
 * The projects list doesn't include members, so this asks each project for its first 3 (one request per row).
 * A row whose request fails simply shows no avatars.
 */
export const useMembersPreview = (projectIds) => {
  const key = projectIds.join(",");
  const [previews, setPreviews] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    key
      .split(",")
      .filter(Boolean)
      .forEach((id) => {
        listProjectMembers(id, { size: 3 }, controller.signal)
          .then((page) => {
            if (controller.signal.aborted) return;
            setPreviews((prev) => ({ ...prev, [id]: { members: page.content, total: page.totalElements } }));
          })
          .catch(() => {});
      });
    return () => controller.abort();
  }, [key]);

  return previews;
};
