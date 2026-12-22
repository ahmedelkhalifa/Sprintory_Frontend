import { useState } from "react";
import { getAiOrder, listPriorities } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { AI_ORDER_LIMIT, PRIORITY_FILTERS, PRIORITY_ORDERS, withDismissals } from "../../utils/priority";
import { RIN_NAME } from "../../utils/assistantChat";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";

// The Assistant page's Priorities section (PMP-197): one page of the suggestions, or of every open task with `showAll`.
// `moved(key, dismissed)` is called after a dismissal was saved or undone: the row changes at once and the page loads
// again. The change only counts for the answer it was made on, so the next load always decides.
// With `showAll` it also asks for Rin's order (ai-docs.md §12.12, `aiOrder`) in the background, never holding up the
// score list: of every task, or the caller's own with `mine`. A change of `mine`, or leaving the view, drops the
// request still running, so an old answer never lands. Its first page has Rin's 30 tasks, so each gets its Why?.
export const usePriorities = ({ projectId, enabled }) => {
  const [{ filter, page }, setView] = useState({ filter: PRIORITY_FILTERS.MISMATCHES, page: 0 });
  const [mine, setMine] = useState(false);
  const [order, setOrder] = useState(PRIORITY_ORDERS.RIN);
  const showAll = filter === PRIORITY_FILTERS.ALL;
  const size = showAll ? AI_ORDER_LIMIT : 20;

  const state = useAsync(
    async (signal) => {
      const result = await listPriorities(projectId, { filter, page, size }, signal);
      // dismissing the last row of the last page leaves that page empty: show the one before it
      if (result.content.length > 0 || page === 0 || result.totalPages === 0) return result;
      return listPriorities(projectId, { filter, page: result.totalPages - 1, size }, signal);
    },
    [projectId, filter, page, size],
    { enabled, fallback: "Couldn't load the suggested priorities." },
  );
  const aiOrder = useAsync((signal) => getAiOrder(projectId, { mine }, signal), [projectId, mine], {
    enabled: enabled && showAll,
    fallback: `Couldn't get ${RIN_NAME}'s order, so this is the score order.`,
  });
  const { data, reload } = state;
  // a stored order comes back at once, a changed project makes a new one
  useReloadOnFocus(reload, aiOrder.reload);

  const [changes, setChanges] = useState({ data: null, byKey: {} });

  return {
    data: changes.data === data ? withDismissals(data, changes.byKey, filter) : data,
    error: state.error,
    reload,
    showAll,
    setShowAll: (all) => setView({ filter: all ? PRIORITY_FILTERS.ALL : PRIORITY_FILTERS.MISMATCHES, page: 0 }),
    setPage: (next) => setView((view) => ({ ...view, page: next })),
    // Rin's order, only while showing all tasks
    aiOrder: { data: aiOrder.data, loading: showAll && aiOrder.loading, error: aiOrder.error, reload: aiOrder.reload },
    mine,
    order,
    // both start on the first page, whose rows give Rin's rows their Why?
    setMine: (next) => {
      setMine(next);
      setView((view) => ({ ...view, page: 0 }));
    },
    setOrder: (next) => {
      setOrder(next);
      setView((view) => ({ ...view, page: 0 }));
    },
    moved: (key, dismissed) => {
      setChanges((prev) => ({ data, byKey: { ...(prev.data === data && prev.byKey), [key]: dismissed } }));
      reload();
    },
  };
};
