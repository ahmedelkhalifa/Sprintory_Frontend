import { useCallback, useMemo } from "react";
import { listPriorities } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { canSeeAssistant, closedProjectText } from "../../utils/insight";
import { MAX_PAGE_SIZE, readAllPages } from "../../utils/page";
import { PRIORITY_FILTERS, suggestionsByTask } from "../../utils/priority";

const loadAll = (projectId, filter) => (signal) =>
  readAllPages((page) => listPriorities(projectId, { filter, page, size: MAX_PAGE_SIZE }, signal));

// The Assistant's part of the Backlog (PMP-197): `suggestions`, the tasks whose priority should go up (the rows' hints),
// and `order`, every scored task, loaded only while the backlog is `sorted` by it. A failed load of the hints shows
// nothing, since the Backlog works without them. `available` is false for someone the Assistant doesn't answer (a
// workspace admin outside the project) and in a completed or archived project
export const useSuggestedPriorities = (project, sorted) => {
  const available = canSeeAssistant(project) && !closedProjectText(project);
  const hints = useAsync(loadAll(project.id, PRIORITY_FILTERS.MISMATCHES), [project.id], { enabled: available });
  const order = useAsync(loadAll(project.id, PRIORITY_FILTERS.ALL), [project.id], {
    enabled: available && sorted,
    fallback: "Couldn't load the suggested order.",
  });
  const { reload: reloadHints } = hints;
  const { reload: reloadOrder } = order;
  const suggestions = useMemo(() => suggestionsByTask(hints.data), [hints.data]);
  const reload = useCallback(() => {
    reloadHints();
    reloadOrder();
  }, [reloadHints, reloadOrder]);

  return { available, suggestions, order, reload };
};
