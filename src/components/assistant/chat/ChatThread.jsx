import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Box, Button, CircularProgress, IconButton, TextField, Tooltip, Typography } from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import ChatMessage from "./ChatMessage";
import { QUESTION_MAX, questionCounter, questionError } from "../../../utils/assistantChat";

const EXAMPLES = ["What is blocking this sprint?", "Which tasks are overdue?", "Who has the most open work?"];

// the open conversation: its messages oldest first (earlier ones on request), the question being answered, and the
// input. While waiting the input is disabled with a loader; a refused question stays in it with the reason under it
const ChatThread = ({ thread, readOnly, project, workspace, onApplied }) => {
const ChatThread = ({ thread, readOnly }) => {
  const [draft, setDraft] = useState("");
  const [touched, setTouched] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const keepScroll = useRef(null);
  const { messages, pending, busy, askError, loading, error, hasOlder, loadOlder, ask, clearAskError } = thread;
  const invalid = touched ? questionError(draft) : "";
  const counter = questionCounter(draft);

  // new messages scroll to the bottom; earlier ones keep the reader where they were
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (keepScroll.current !== null) {
      el.scrollTop = el.scrollHeight - keepScroll.current;
      keepScroll.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, pending]);

  // the input comes back focused once a question has finished, never on the page's first load (keyboard users
  // start at the top of the page)
  const [finished, setFinished] = useState(0);
  useEffect(() => {
    if (finished) inputRef.current?.focus({ preventScroll: true });
  }, [finished]);

  const send = async () => {
    setTouched(true);
    if (busy || questionError(draft)) return;
    const question = draft.trim();
    const ok = await ask(question);
    if (ok) {
      setDraft("");
      setTouched(false);
    }
    setFinished((n) => n + 1);
  };

  const older = () => {
    keepScroll.current = listRef.current ? listRef.current.scrollHeight - listRef.current.scrollTop : null;
    loadOlder();
  };

  const empty = !loading && !error && messages.length === 0 && !pending;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <Box
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-busy={Boolean(pending) || loading}
        aria-label="Conversation"
        sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 2.5 }, py: 2 }}
      >
        {hasOlder && (
          <Box sx={{ textAlign: "center", mb: 2 }}>
            <Button size="small" onClick={older} loading={loading}>
              Show earlier messages
            </Button>
          </Box>
        )}
        {loading && messages.length === 0 && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={24} aria-label="Loading messages" />
          </Box>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {empty && (
          <Box sx={{ py: 3, textAlign: "center" }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Ask about this project's tasks, sprints, people and risks. Answers cite where the facts come from.
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1, mt: 1.5 }}>
              {EXAMPLES.map((example) => (
                <Button
                  key={example}
                  size="small"
                  onClick={() => {
                    setDraft(example);
                    inputRef.current?.focus();
                  }}
                >
                  {example}
                </Button>
              ))}
            </Box>
          </Box>
        )}
        <Box component="ol" sx={{ m: 0, p: 0, display: "flex", flexDirection: "column", gap: 2.5 }}>
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} project={project} workspace={workspace} onApplied={onApplied} />
            <ChatMessage key={message.id} message={message} />
          ))}
          {pending && (
            <>
              <ChatMessage message={{ id: "pending", role: "USER", text: pending }} />
              <Box component="li" sx={{ listStyle: "none", display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                <CircularProgress size={16} color="inherit" />
                <Typography variant="body2">Looking into it… this can take up to a minute.</Typography>
              </Box>
            </>
          )}
        </Box>
      </Box>

      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        sx={{ borderTop: 1, borderColor: "divider", px: { xs: 2, sm: 2.5 }, py: 1.5 }}
      >
        {readOnly && (
          <Typography variant="caption" component="p" sx={{ mb: 1, color: "text.secondary" }}>
            {readOnly}
          </Typography>
        )}
        <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1 }}>
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline
            maxRows={6}
            size="small"
            placeholder={
              busy && !pending
                ? "Another conversation is still being answered"
                : "Ask the assistant about this project"
            }
            value={draft}
            disabled={busy}
            onChange={(event) => {
              setDraft(event.target.value);
              if (askError) clearAskError();
            }}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter is a new line (and a composing IME keeps its Enter)
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
            error={Boolean(invalid)}
            slotProps={{ htmlInput: { "aria-label": "Your question", maxLength: QUESTION_MAX + 200 } }}
          />
          <Tooltip title="Send (Enter)">
            <span>
              <IconButton type="submit" color="primary" disabled={busy || !draft.trim()} aria-label="Send question">
                {pending ? <CircularProgress size={20} /> : <SendIcon />}
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 0.5, minHeight: 20 }}>
          <Typography variant="caption" role={invalid || askError ? "alert" : undefined} sx={{ color: "error.main" }}>
            {invalid || askError}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary", flexShrink: 0 }}>
            {counter}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default ChatThread;
