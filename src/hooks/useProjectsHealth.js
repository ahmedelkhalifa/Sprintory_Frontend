import { useEffect, useState } from "react";
import { getProjectsHealth } from "../api/projectHealthApi";
import { healthBatchIds, healthById } from "../utils/projectHealth";

/**
 * The health labels of the projects shown in a list (PMP-184, backend project-health-docs.md §4):
 * { [projectId]: health }, filled by one batch request after the list itself has loaded, and again whenever the
 * shown projects change (another page, a search). A project missing from the answer (a workspace admin who isn't a
 * member) has no entry, so its card shows no label. A failed request simply shows no labels.
 */
export const useProjectsHealth = (workspaceId, projectIds) => {
  const key = healthBatchIds(projectIds).join(",");
  const [result, setResult] = useState({ key: "", byId: {} });

  useEffect(() => {
    if (!workspaceId || !key) return undefined;
    const controller = new AbortController();
    getProjectsHealth(workspaceId, key.split(","), controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setResult({ key, byId: healthById(list) });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [workspaceId, key]);

  // labels from an older list never show on a new one
  return result.key === key ? result.byId : {};
};
