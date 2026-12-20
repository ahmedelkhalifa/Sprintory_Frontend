import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { askQuestion, createConversation, deleteConversation, listMessages } from "../../../api/assistantChatApi";
import { errorCode, errorMessage, isAbort } from "../../../utils/apiError";
import {
  assistantErrorText,
  chronological,
  hasOlderPage,
  isTimeout,
  prependOlder,
} from "../../../utils/assistantChat";

const PAGE_SIZE = 50;
const EMPTY = { messages: [], page: 0, hasOlder: false, loading: false, error: "", missing: false };

// adds a turn's messages, skipping any a reload already brought in
const appendTurn = (messages, turn) => {
  const seen = new Set(messages.map((message) => message.id));
  return [...messages, ...[turn.userMessage, turn.assistantMessage].filter((m) => m && !seen.has(m.id))];
};

// One conversation's messages and the question being asked. Without a conversation the first question creates one and
// `onConversation` selects it; if that first question is refused, the empty conversation is deleted again. Nothing is
// streamed or resent: a refused question stays in the input and nothing is saved (§14.5). The question, its answer and
// its error belong to the conversation it was asked in (`target`), so switching while it's answered never shows them in
// another one; the conversation list is updated either way
export const useChatThread = (projectId, conversationId, { onConversation, onMissing }) => {
  const [state, setState] = useState(EMPTY);
  // { question, target }: target is null until a new conversation exists
  const [pending, setPending] = useState(null);
  const [askError, setAskError] = useState(null);
  // the conversation this page just created and filled: loading it again would only race the answer
  const filled = useRef(null);
  const alive = useRef(true);
  // what's open now, and the latest callbacks: an answer arrives long after the click that asked
  const openId = useRef(conversationId ?? null);
  const callbacks = useRef({ onConversation, onMissing });
  useLayoutEffect(() => {
    openId.current = conversationId ?? null;
    callbacks.current = { onConversation, onMissing };
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    // an error stays with its own conversation
    setAskError((prev) => (prev && prev.target === (conversationId ?? null) ? prev : null));
    if (!conversationId) {
      setState(EMPTY);
      return undefined;
    }
    if (filled.current === conversationId) {
      filled.current = null;
      return undefined;
    }
    filled.current = null;
    const controller = new AbortController();
    setState({ ...EMPTY, loading: true });
    listMessages(projectId, conversationId, { page: 0, size: PAGE_SIZE }, controller.signal)
      .then((page) =>
        setState({ ...EMPTY, messages: chronological(page.content), page: page.page ?? 0, hasOlder: hasOlderPage(page) }),
      )
      .catch((err) => {
        if (isAbort(err)) return;
        const missing = errorCode(err) === "RESOURCE_NOT_FOUND";
        setState({
          ...EMPTY,
          missing,
          error: missing
            ? "This conversation no longer exists. It may have been deleted or expired."
            : errorMessage(err, "Couldn't load this conversation."),
        });
      });
    return () => controller.abort();
  }, [projectId, conversationId]);

  const loadOlder = useCallback(async () => {
    const id = conversationId;
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const page = await listMessages(projectId, id, { page: state.page + 1, size: PAGE_SIZE });
      if (!alive.current || openId.current !== id) return;
      setState((prev) => ({
        ...prev,
        messages: prependOlder(prev.messages, page.content),
        page: page.page ?? prev.page + 1,
        hasOlder: hasOlderPage(page),
        loading: false,
      }));
    } catch (err) {
      if (!alive.current || openId.current !== id) return;
      setState((prev) => ({ ...prev, loading: false, error: errorMessage(err, "Couldn't load earlier messages.") }));
    }
  }, [projectId, conversationId, state.page]);

  // resolves true when the question was answered (the input can be cleared), false when it was refused
  const ask = useCallback(
    async (question) => {
      let id = conversationId ?? null;
      let created = false;
      setAskError(null);
      setPending({ question, target: id });
      try {
        if (!id) {
          const conversation = await createConversation(projectId);
          id = conversation.id;
          created = true;
          // still on "new": open it; elsewhere it only joins the list
          const open = alive.current && openId.current === null;
          if (open) filled.current = id;
          if (alive.current) setPending({ question, target: id });
          callbacks.current.onConversation(conversation, { select: open });
        }
        const turn = await askQuestion(projectId, id, question);
        if (!alive.current) return true;
        if (openId.current === id) {
          setState((prev) => ({ ...prev, messages: appendTurn(prev.messages, turn), error: "", missing: false }));
        }
        if (turn.conversation) callbacks.current.onConversation(turn.conversation, { select: false });
        return true;
      } catch (err) {
        if (!alive.current) return false;
        if (errorCode(err) === "RESOURCE_NOT_FOUND" && id) {
          callbacks.current.onMissing(id);
        } else if (created && !isTimeout(err)) {
          // refused, so nothing was saved: don't leave an empty "New conversation" behind. After a timeout the
          // backend may still save the answer, so that one stays
          deleteConversation(projectId, id).catch(() => {});
          callbacks.current.onMissing(id);
        }
        // a deleted new conversation hands its error back to "new", where the question still is
        const target = created && !isTimeout(err) ? null : id;
        setAskError({ target, text: assistantErrorText(err, "Couldn't get an answer. Try again.") });
        return false;
      } finally {
        if (alive.current) setPending(null);
      }
    },
    [projectId, conversationId],
  );

  const target = conversationId ?? null;
  const shown = pending && pending.target === target ? pending.question : null;
  const shownError = askError && askError.target === target ? askError.text : "";
  return {
    ...state,
    pending: shown,
    // one question at a time, whichever conversation it's in
    busy: Boolean(pending),
    askError: shownError,
    clearAskError: () => setAskError(null),
    loadOlder,
    ask,
  };
};
