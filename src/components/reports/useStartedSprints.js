import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { startedSprints } from "../../utils/burndown";

// the sprints a burndown exists for, the default one first
export const useStartedSprints = (projectId) =>
  useAsync(
    async (signal) => {
      const [current, ended] = await Promise.all([listSprints(projectId, signal), listAllEndedSprints(projectId, signal)]);
      return startedSprints(current, ended);
    },
    [projectId],
    { fallback: "Couldn't load the sprints. Please try again." },
  );
