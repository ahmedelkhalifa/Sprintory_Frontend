import api from "./client";

// The Assistant's chat (PMP-199, backend docs/ai-docs.md §14.2-§14.4; summary in docs/archive/dev-docs/assistant.md).
// Conversations are private: the backend lists and opens only the caller's own, in this project, and answers 404 for
// anyone else's id (a PM's or admin's too) and for an expired one. Project members with VIEW_WORK only, Viewers included.

// an answer may take the agent's whole 50-second budget plus saving it, so the request waits longer than that
const ANSWER_TIMEOUT_MS = 70_000;

// one page (PageResponse) of the caller's conversations, newest message first
export const listConversations = (projectId, { page = 0, size = 20 } = {}, signal) =>
  api.get(`/projects/${projectId}/ai/conversations`, { params: { page, size }, signal }).then((res) => res.data);

// an empty conversation titled "New conversation"; the first question gives it its title
export const createConversation = (projectId) =>
  api.post(`/projects/${projectId}/ai/conversations`).then((res) => res.data);

// a trimmed title of at most 120 characters; doesn't move the conversation up the list or keep it longer
export const renameConversation = (projectId, conversationId, title) =>
  api.patch(`/projects/${projectId}/ai/conversations/${conversationId}`, { title }).then((res) => res.data);

// deletes it and all its messages for good
export const deleteConversation = (projectId, conversationId) =>
  api.delete(`/projects/${projectId}/ai/conversations/${conversationId}`);

// one page of saved messages, NEWEST first: the chat reverses each page and puts older pages above
export const listMessages = (projectId, conversationId, { page = 0, size = 50 } = {}, signal) =>
  api
    .get(`/projects/${projectId}/ai/conversations/${conversationId}/messages`, { params: { page, size }, signal })
    .then((res) => res.data);

// asks one question (trimmed, at most 2,000 characters) and answers the whole saved turn:
// { conversation, userMessage, assistantMessage }. A refusal (AI_DISABLED, AI_UNAVAILABLE, AI_RATE_LIMIT,
// AI_BUDGET_EXCEEDED, 409 while another question of this conversation is being answered) saves nothing
export const askQuestion = (projectId, conversationId, message) =>
  api
    .post(`/projects/${projectId}/ai/conversations/${conversationId}/messages`, { message }, { timeout: ANSWER_TIMEOUT_MS })
    .then((res) => res.data);
