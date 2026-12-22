import api from "./client";
import { chatSocketUrl } from "../utils/chat";

// Project chat (backend project-chat-docs.md). REST gives the history and the socket token; messages are sent,
// edited and deleted over STOMP (useProjectChat).

// a short-lived (120 s) token for one STOMP CONNECT; the cookies can't be read by the socket client.
// Fetch a new one for every (re)connect, keep it only in memory.
export const getChatSocketToken = async (signal) => {
  const res = await api.post("/chat/socket-token", undefined, { signal });
  return res.data;
};

// a page of messages, oldest first, deleted ones as tombstones: { messages, nextBefore, hasMore }.
// `before` is the oldest id already loaded (exclusive), none for the newest page; `limit` 1..100
export const getChatHistory = async (projectId, { channelId, before, at, limit = 50 } = {}, signal) => {
  const base = `/projects/${projectId}/chat`;
  const res = await api.get(channelId == null ? `${base}/messages` : `${base}/channels/${channelId}/messages`, {
    params: { limit, ...(before ? { before } : {}), ...(at ? { at } : {}) },
    signal,
  });
  return res.data;
};

// the WebSocket address on the backend's host (VITE_API_URL's origin)
export const getChatWebSocketUrl = () => chatSocketUrl(api.defaults.baseURL, window.location.origin);

const channelBase = (projectId) => `/projects/${projectId}/chat/channels`;

export const getChatChannels = async (projectId, signal) =>
  (await api.get(channelBase(projectId), { signal })).data;
export const createChatChannel = async (projectId, name) =>
  (await api.post(channelBase(projectId), { name })).data;
export const renameChatChannel = async (projectId, channelId, name) =>
  (await api.patch(`${channelBase(projectId)}/${channelId}`, { name })).data;
export const archiveChatChannel = async (projectId, channelId, archive = true) =>
  (await api.post(`${channelBase(projectId)}/${channelId}/${archive ? "archive" : "restore"}`)).data;
export const markChatRead = async (projectId, channelId, throughMessageId, signal) =>
  (await api.post(`${channelBase(projectId)}/${channelId}/read`, { throughMessageId }, { signal })).data;
export const getChatUnreadCounts = async (workspaceId, signal) =>
  (await api.get("/chat/unread-counts", { params: { workspaceId }, signal })).data;
