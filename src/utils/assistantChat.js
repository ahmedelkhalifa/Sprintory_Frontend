// The Assistant's chat (PMP-199, ai-docs.md §14.3-§14.5): pure helpers for the conversation list, the messages and the
// proposal cards. The backend answers, cites, titles and keeps the conversations; these only order and word what it sent.

import { errorMessage } from "./apiError.js";

const NUMBER = new Intl.NumberFormat("en-US");

// ---- asking ----

export const QUESTION_MAX = 2000;

// "" when the question may be sent; the backend checks the same rule again
export const questionError = (text) => {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return "Type a question first.";
  if (trimmed.length > QUESTION_MAX) {
    return `A question can be up to ${NUMBER.format(QUESTION_MAX)} characters. This one has ${NUMBER.format(trimmed.length)}.`;
  }
  return "";
};

// "120 / 2,000" under the input, only once it's worth knowing
export const questionCounter = (text) => {
  const length = String(text ?? "").trim().length;
  return length >= QUESTION_MAX * 0.8 ? `${NUMBER.format(length)} / ${NUMBER.format(QUESTION_MAX)}` : "";
};

// our words for refusals of a question or a conversation change. The four AI codes keep the shared texts of
// apiError.js (with the hint for AI_DISABLED); CONFLICT here is a question still being answered, not a taken name
export const CHAT_ERROR_MESSAGES = {
  CONFLICT: "A question in this conversation is still being answered. Try again when it's done.",
  VALIDATION_ERROR: null,
  BAD_REQUEST: null,
  RESOURCE_NOT_FOUND: "This conversation no longer exists. It may have been deleted or expired.",
};

// a request that ran past the client's 70-second wait gets no answer at all, which isn't "can't reach the server"
export const isTimeout = (err) => err?.code === "ECONNABORTED" || err?.code === "ETIMEDOUT";
export const TIMEOUT_TEXT = "The assistant took too long to answer. Try again.";

// the text shown next to the input or the Generate button; the draft stays where it was
export const assistantErrorText = (err, fallback, overrides = CHAT_ERROR_MESSAGES) =>
  isTimeout(err) ? TIMEOUT_TEXT : errorMessage(err, fallback, overrides);

// ---- conversations ----

export const NEW_CONVERSATION_TITLE = "New conversation";
export const TITLE_MAX = 120;

// a rename: "" when fine (the backend trims it the same way)
export const titleError = (title) => {
  const trimmed = String(title ?? "").trim();
  if (!trimmed) return "Give the conversation a name.";
  if (trimmed.length > TITLE_MAX) return `A name can be up to ${TITLE_MAX} characters.`;
  return "";
};

// what the list sorts on: the last message, or the creation of an empty one
export const conversationTime = (conversation) => conversation?.lastMessageAt ?? conversation?.createdAt ?? null;

const byNewest = (a, b) => {
  const diff = Date.parse(conversationTime(b) ?? 0) - Date.parse(conversationTime(a) ?? 0);
  if (diff) return diff;
  return String(a.id).localeCompare(String(b.id));
};

// puts a new or changed conversation into the list, in the backend's order (newest message first, then id)
export const upsertConversation = (list, conversation) =>
  [conversation, ...(list ?? []).filter((c) => c.id !== conversation.id)].sort(byNewest);

export const removeConversation = (list, id) => (list ?? []).filter((c) => c.id !== id);

// adds a further page of the list, keeping each conversation once
export const appendConversations = (list, page) => {
  const seen = new Set((list ?? []).map((c) => c.id));
  return [...(list ?? []), ...(page ?? []).filter((c) => !seen.has(c.id))];
};

const DAY = 24 * 60 * 60 * 1000;

// "Deleted in 29 days" (30 days after the last message; reading or renaming doesn't move it)
export const expiryText = (conversation, now = Date.now()) => {
  const at = Date.parse(conversation?.expiresAt ?? "");
  if (Number.isNaN(at)) return "";
  const days = Math.ceil((at - now) / DAY);
  if (days <= 1) return "Deleted within a day";
  return `Deleted in ${days} days`;
};

// ---- messages ----

// a page comes newest first; the chat shows the oldest first
export const chronological = (messages) => [...(messages ?? [])].reverse();

// an older page goes above the messages already shown, each message once
export const prependOlder = (messages, olderPageNewestFirst) => {
  const seen = new Set((messages ?? []).map((m) => m.id));
  return [...chronological(olderPageNewestFirst).filter((m) => !seen.has(m.id)), ...(messages ?? [])];
};

// whether a further page of older messages exists, from the PageResponse just read
export const hasOlderPage = (page) => Boolean(page) && page.page + 1 < page.totalPages;

// why an answer stopped before the model finished: the text says what was found so far
export const STOP_REASONS = {
  TOOL_LIMIT: "Stopped after the most tool calls an answer may make.",
  TIME_LIMIT: "Stopped when the time for an answer ran out.",
};
export const stopReasonText = (stopReason) => STOP_REASONS[stopReason] ?? "";

// "Steps (3)" — the tools the answer used, collapsed by default
export const stepsTitle = (steps) => `Steps (${steps?.length ?? 0})`;
export const stepFailed = (step) => step?.status !== "OK";

// the closed project's note: answers still come, proposals don't
export const READ_ONLY_CHAT_TEXT = "This project is read-only. The assistant answers questions, but won't propose changes.";

// ---- proposal cards (ai-docs.md §7; Apply and Cancel come with the proposals story) ----

const codeLabel = (code) => {
  const words = String(code ?? "").toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const PROPOSAL_STATUSES = {
  PENDING: { text: "Waiting for you", tone: "primary.main" },
  APPLIED: { text: "Applied", tone: "success.main" },
  CANCELLED: { text: "Cancelled", tone: "text.secondary" },
  FAILED: { text: "Failed", tone: "error.main" },
  EXPIRED: { text: "Expired", tone: "text.secondary" },
};

export const proposalStatus = (status) => PROPOSAL_STATUSES[status] ?? { text: codeLabel(status), tone: "text.secondary" };

// "UPDATE_TASK" -> "Update task"
export const proposalActionLabel = (actionType) => codeLabel(actionType);

// a value of the preview as words: never an object's JSON shown raw
export const previewValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" || typeof value === "string") return String(value);
  return "…";
};

// the preview's items with their changes, whatever a newer backend leaves out
export const proposalItems = (proposal) =>
  (Array.isArray(proposal?.preview?.items) ? proposal.preview.items : []).map((item) => ({
    label: String(item?.label ?? ""),
    changes: (Array.isArray(item?.changes) ? item.changes : []).map((change) => ({
      field: codeLabel(change?.field),
      current: "current" in (change ?? {}) ? previewValue(change.current) : null,
      proposed: previewValue(change?.proposed),
    })),
  }));

export const proposalSummary = (proposal) =>
  typeof proposal?.preview?.summary === "string" && proposal.preview.summary.trim()
    ? proposal.preview.summary
    : proposalActionLabel(proposal?.actionType);

export const PROPOSAL_APPLY_NOTE = "Applying proposals isn't available yet. Nothing has changed in the project.";
