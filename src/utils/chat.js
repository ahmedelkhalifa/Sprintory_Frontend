import { PERMISSIONS } from "../constants/projects.js";
import { can, isProjectReadOnly } from "./project.js";
import { isWorkspaceArchived, workspacePath } from "./workspace.js";

// Project chat helpers (backend project-chat-docs.md). Messages come oldest first; REST pages and live events
// overlap, so they are merged by id (ids grow with time) and the newest copy of a message wins.
export const mergeChatMessages = (current = [], incoming = []) => {
  const byId = new Map();
  for (const message of [...current, ...incoming]) {
    if (Number.isSafeInteger(Number(message?.id)) && Number(message.id) > 0) byId.set(Number(message.id), message);
  }
  return [...byId.values()].sort((a, b) => Number(a.id) - Number(b.id));
};

export const CHAT_EVENTS = ["CREATED", "EDITED", "DELETED"];

// a live `ChatChanged` frame applied to the list; anything else leaves it as it is
export const applyChatEvent = (messages, event) =>
  event && CHAT_EVENTS.includes(event.type) && event.message ? mergeChatMessages(messages, [event.message]) : messages;

// Chat is for the project's members only, Viewers included: a workspace admin outside the project can't open it
// (a project in a list has the caller's `roles`; without them, VIEW_WORK says the same)
export const canOpenProjectChat = (project) =>
  Array.isArray(project?.roles) ? project.roles.length > 0 : can(project, PERMISSIONS.VIEW_WORK);

// sending, editing and deleting own messages: COMMENT (not Viewers), nothing read-only (a completed or archived project or workspace)
export const canWriteChat = (project, workspace) =>
  can(project, PERMISSIONS.COMMENT) && !isProjectReadOnly(project) && !isWorkspaceArchived(workspace);

// the author edits; nobody else, not even the Project Manager
export const canEditChatMessage = (message, project, workspace, userId) =>
  !message?.deleted && canWriteChat(project, workspace) && Number(message.authorId) === Number(userId);

// the author, or anyone with MODERATE_COMMENTS
export const canDeleteChatMessage = (message, project, workspace, userId) =>
  !message?.deleted &&
  canWriteChat(project, workspace) &&
  (Number(message.authorId) === Number(userId) || can(project, PERMISSIONS.MODERATE_COMMENTS));

// the native WebSocket endpoint on the backend's host: ws://host/ws/chat, wss:// under https
export const chatSocketUrl = (apiUrl, browserOrigin = "http://localhost:5173") => {
  const url = new URL(apiUrl || "/api/v1", browserOrigin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/ws/chat";
  url.search = "";
  url.hash = "";
  return url.toString();
};

// which action a refused frame on /user/queue/errors was: its `path` is the STOMP destination,
// e.g. "/app/projects/42/chat.send" → "send"
export const chatErrorAction = (path) => /\/chat(?:\/channels\/[1-9][0-9]*)?\.(send|edit|delete)$/.exec(path ?? "")?.[1] ?? null;

// the projects whose chat the caller can open, from every page of the project list, by name
export const chatProjectsFromPages = (pages) => {
  const byId = new Map();
  for (const page of pages) {
    for (const project of page.content ?? []) {
      if (project?.id != null && canOpenProjectChat(project)) byId.set(String(project.id), project);
    }
  }
  return [...byId.values()].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
};

// the workspace's Chats page, and one project's conversation on it
export const chatsPath = (workspace) => `${workspacePath(workspace)}/chats`;
export const chatConversationPath = (workspace, project) => `${chatsPath(workspace)}/${project.id}`;

export const CHAT_READ_CHANGED = "chat-read-state-changed";

// A late frame or page from another channel must never populate the current list.
export const isChannelEvent = (event, projectId, channelId) =>
  Number(event?.projectId) === Number(projectId) &&
  Number(event?.channelId) === Number(channelId) &&
  Number(event?.message?.projectId) === Number(projectId) &&
  Number(event?.message?.channelId) === Number(channelId) &&
  CHAT_EVENTS.includes(event.type);

export const parseChatId = (value) => {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
};

export const chatChannelSelection = (data, params) => {
  const requested = params.get("channelId");
  const anchor = params.get("messageId");
  const id = requested === null ? data?.defaultChannelId : parseChatId(requested);
  return {
    channel: data?.channels?.find((row) => row.id === id) ?? null,
    anchor: anchor === null ? null : parseChatId(anchor),
    invalid: (requested !== null && id === null) || (anchor !== null && parseChatId(anchor) === null),
  };
};

export const channelNameError = (name) => {
  const value = name.trim();
  const invalid = [...name].some((char) => {
    const code = char.codePointAt(0);
    return code < 32 || (code >= 127 && code <= 159) || code === 0x2028 || code === 0x2029;
  });
  if (!value || invalid) return "Enter a single-line channel name.";
  if ([...value].length > 60) return "Channel names can have at most 60 characters.";
  return "";
};
