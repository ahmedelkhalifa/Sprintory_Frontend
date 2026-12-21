import { useEffect } from "react";
import { Client } from "@stomp/stompjs";
import { getChatSocketToken, getChatUnreadCounts, getChatWebSocketUrl } from "../api/chatApi";
import { CHAT_READ_CHANGED } from "../utils/chat";
import { useAsync } from "./useAsync";

// One metadata-only connection per visible project list (no message content).
// Server counts, never local increments, are the source of truth.
export const useChatUnread = (workspaceId, projectIds) => {
  const ids = [...new Set(projectIds.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b).join(",");
  const state = useAsync((signal) => getChatUnreadCounts(workspaceId, signal), [workspaceId, ids], {
    enabled: Boolean(workspaceId && ids),
  });
  const reload = state.reload;

  useEffect(() => {
    if (!ids || !workspaceId) return undefined;
    const controller = new AbortController();
    let timer;
    const refresh = () => {
      if (controller.signal.aborted) return;
      clearTimeout(timer);
      timer = setTimeout(reload, 140);
    };
    const client = new Client({
      brokerURL: getChatWebSocketUrl(),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      beforeConnect: async () => {
        const { token } = await getChatSocketToken(controller.signal);
        client.connectHeaders = { Authorization: `Bearer ${token}` };
      },
      onConnect: () => {
        if (controller.signal.aborted) return;
        for (const id of ids.split(",")) {
          client.subscribe(`/topic/projects/${id}/chat/channels`, refresh);
        }
        refresh();
      },
      onStompError: refresh,
      debug: () => {},
    });
    client.activate();
    window.addEventListener("focus", refresh);
    window.addEventListener(CHAT_READ_CHANGED, refresh);
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(CHAT_READ_CHANGED, refresh);
      void client.deactivate();
    };
  }, [workspaceId, ids, reload]);

  return Object.fromEntries((state.data?.projects ?? []).map((p) => [p.projectId, p.unreadCount]));
};
