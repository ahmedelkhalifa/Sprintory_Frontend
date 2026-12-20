import { useCallback, useEffect, useState } from "react";
import { listConversations } from "../../../api/assistantChatApi";
import { errorMessage, isAbort } from "../../../utils/apiError";
import { appendConversations, removeConversation, upsertConversation } from "../../../utils/assistantChat";

const PAGE_SIZE = 20;

// the caller's own conversations in this project, newest message first, 20 at a time. Changes made on this page
// (a new question, a rename, a delete) are put into the list from their responses instead of reloading it
export const useConversations = (projectId) => {
  const [state, setState] = useState({ items: [], page: -1, totalPages: 0, loading: true, error: "" });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    listConversations(projectId, { page: 0, size: PAGE_SIZE }, controller.signal)
      .then((page) =>
        setState({ items: page.content ?? [], page: page.page ?? 0, totalPages: page.totalPages ?? 0, loading: false, error: "" }),
      )
      .catch((err) => {
        if (isAbort(err)) return;
        setState((prev) => ({ ...prev, loading: false, error: errorMessage(err, "Couldn't load your conversations.") }));
      });
    return () => controller.abort();
  }, [projectId, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const loadMore = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const page = await listConversations(projectId, { page: state.page + 1, size: PAGE_SIZE });
      setState((prev) => ({
        items: appendConversations(prev.items, page.content),
        page: page.page ?? prev.page + 1,
        totalPages: page.totalPages ?? prev.totalPages,
        loading: false,
        error: "",
      }));
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: errorMessage(err, "Couldn't load more conversations.") }));
    }
  }, [projectId, state.page]);

  const upsert = useCallback((conversation) => setState((prev) => ({ ...prev, items: upsertConversation(prev.items, conversation) })), []);
  const remove = useCallback((id) => setState((prev) => ({ ...prev, items: removeConversation(prev.items, id) })), []);

  return {
    conversations: state.items,
    loading: state.loading,
    error: state.error,
    hasMore: state.page + 1 < state.totalPages,
    loadMore,
    reload,
    upsert,
    remove,
  };
};
