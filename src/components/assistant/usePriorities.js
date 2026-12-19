import { useState } from "react";
import { listPriorities } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { PRIORITY_FILTERS, withDismissals } from "../../utils/priority";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";

// The Assistant page's Priorities section (PMP-197): one page of the suggestions, or of every open task with `showAll`.
// `moved(key, dismissed)` is called after a dismissal was saved or undone: the row changes at once and the page loads
// again. The change only counts for the answer it was made on, so the next load always decides.
export const usePriorities = ({ projectId, enabled }) => {
  const [{ filter, page }, setView] = useState({ filter: PRIORITY_FILTERS.MISMATCHES, page: 0 });
  const state = useAsync(
    async (signal) => {
      const result = await listPriorities(projectId, { filter, page }, signal);
      // dismissing the last row of the last page leaves that page empty: show the one before it
      if (result.content.length > 0 || page === 0 || result.totalPages === 0) return result;
      return listPriorities(projectId, { filter, page: result.totalPages - 1 }, signal);
    },
    [projectId, filter, page],
    { enabled, fallback: "Couldn't load the suggested priorities." },
  );
  const { data, reload } = state;
  useReloadOnFocus(reload);

  const [changes, setChanges] = useState({ data: null, byKey: {} });

  return {
    data: changes.data === data ? withDismissals(data, changes.byKey, filter) : data,
    error: state.error,
    reload,
    showAll: filter === PRIORITY_FILTERS.ALL,
    setShowAll: (all) => setView({ filter: all ? PRIORITY_FILTERS.ALL : PRIORITY_FILTERS.MISMATCHES, page: 0 }),
    setPage: (next) => setView((view) => ({ ...view, page: next })),
    moved: (key, dismissed) => {
      setChanges((prev) => ({ data, byKey: { ...(prev.data === data && prev.byKey), [key]: dismissed } }));
      reload();
    },
  };
};
