import { useCallback, useEffect, useRef, useState } from "react";
import { askQuestion, createConversation, listMessages } from "../../../api/assistantChatApi";
import { errorCode, errorMessage, isAbort } from "../../../utils/apiError";
import { assistantErrorText, chronological, hasOlderPage, prependOlder } from "../../../utils/assistantChat";

const PAGE_SIZE = 50;
const EMPTY = { messages: [], page: 0, hasOlder: false, loading: false, error: "", missing: false };

// One conversation's messages and the question being asked. Without a conversation the first question creates one
// (so an empty "New conversation" is never left behind) and `onConversation` selects it. Nothing is streamed or
// resent: a refused question stays in the input and nothing is saved (§14.5)
export const useChatThread = (projectId, conversationId, { onConversation, onMissing }) => {
  const [state, setState] = useState(EMPTY);
  const [pending, setPending] = useState(null);
  const [askError, setAskError] = useState("");
  // the conversation this page just created and filled: loading it again would only race the answer
  const filled = useRef(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    setAskError("");
    if (!conversationId) {
      setState(EMPTY);
      return undefined;
    }
    if (filled.current === conversationId) {
      filled.current = null;
      return undefined;
    }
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
    setState((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const page = await listMessages(projectId, conversationId, { page: state.page + 1, size: PAGE_SIZE });
      setState((prev) => ({
        ...prev,
        messages: prependOlder(prev.messages, page.content),
        page: page.page ?? prev.page + 1,
        hasOlder: hasOlderPage(page),
        loading: false,
      }));
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: errorMessage(err, "Couldn't load earlier messages.") }));
    }
  }, [projectId, conversationId, state.page]);

  // resolves true when the question was answered (the input can be cleared), false when it was refused
  const ask = useCallback(
    async (question) => {
      setAskError("");
      setPending(question);
      try {
        let id = conversationId;
        if (!id) {
          const created = await createConversation(projectId);
          id = created.id;
          filled.current = id;
          onConversation(created, { select: true });
        }
        const turn = await askQuestion(projectId, id, question);
        if (!alive.current) return true;
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, turn.userMessage, turn.assistantMessage].filter(Boolean),
          error: "",
          missing: false,
        }));
        if (turn.conversation) onConversation(turn.conversation, { select: false });
        return true;
      } catch (err) {
        if (!alive.current) return false;
        if (errorCode(err) === "RESOURCE_NOT_FOUND" && conversationId) onMissing(conversationId);
        setAskError(assistantErrorText(err, "Couldn't get an answer. Try again."));
        return false;
      } finally {
        if (alive.current) setPending(null);
      }
    },
    [projectId, conversationId, onConversation, onMissing],
  );

  return { ...state, pending, askError, clearAskError: () => setAskError(""), loadOlder, ask };
};
