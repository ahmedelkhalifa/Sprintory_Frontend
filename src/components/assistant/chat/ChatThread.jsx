import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Typography } from "@mui/material";
import ChatMessage, { RinRow } from "./ChatMessage";
import RinMark from "../rin/RinMark";
import RinComposer from "../rin/RinComposer";
import { useAuth } from "../../../context/AuthContext";
import { FADE_IN_SX } from "../../../theme/motion";
import { RIN_EXAMPLES, questionCounter, questionError, rinGreeting } from "../../../utils/assistantChat";

// Rin introducing itself in an empty conversation, with a few questions to start from (a click puts one in the input)
const Greeting = ({ projectName, compact, onPick }) => {
  const { user } = useAuth();
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        maxWidth: 520,
        mx: "auto",
        py: compact ? 3 : 6,
        ...FADE_IN_SX,
      }}
    >
      <RinMark size={compact ? 40 : 56} />
      <Typography variant={compact ? "h6" : "h5"} component="h2" sx={{ mt: 2 }}>
        {rinGreeting(user)}
      </Typography>
      <Typography variant="body2" sx={{ mt: 0.75, color: "text.secondary", maxWidth: 440 }}>
        Ask me about {projectName}: its tasks, sprints, people and risks. Every answer shows where its facts come from.
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1, mt: 2.5 }}>
        {RIN_EXAMPLES.map((example) => (
          <Chip key={example} label={example} variant="outlined" clickable onClick={() => onPick(example)} />
        ))}
      </Box>
    </Box>
  );
};

// the open conversation: its messages oldest first (earlier ones on request), the question being answered with Rin
// thinking under it, and the composer. While waiting the input is disabled; a refused question stays in it with the
// reason under it. `compact` is the floating panel's size; `onNavigate` runs when a link in an answer is followed
const ChatThread = ({ thread, readOnly, project, workspace, onApplied, compact = false, onNavigate }) => {
  const [draft, setDraft] = useState("");
  const [touched, setTouched] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const keepScroll = useRef(null);
  const { messages, pending, busy, askError, loading, error, hasOlder, loadOlder, ask, clearAskError } = thread;
  const invalid = touched ? questionError(draft) : "";
  const counter = questionCounter(draft);
  const px = compact ? 2 : { xs: 2, sm: 3 };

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
  // the conversation reads in one column of a comfortable width, centred on the wide page
  const column = { maxWidth: compact ? "none" : 760, mx: "auto", width: "100%" };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <Box
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-busy={Boolean(pending) || loading}
        aria-label="Conversation"
        sx={{ flex: 1, minHeight: 0, overflowY: "auto", px, py: compact ? 2 : 3 }}
      >
        <Box sx={column}>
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
            <Greeting
              projectName={project.name}
              compact={compact}
              onPick={(example) => {
                setDraft(example);
                inputRef.current?.focus();
              }}
            />
          )}
          <Box component="ol" sx={{ m: 0, p: 0, display: "flex", flexDirection: "column", gap: 3 }}>
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                project={project}
                workspace={workspace}
                onApplied={onApplied}
                onNavigate={onNavigate}
              />
            ))}
            {pending && (
              <>
                <ChatMessage message={{ id: "pending", role: "USER", text: pending }} />
                <RinRow thinking>
                  <Typography variant="body2" sx={{ color: "text.secondary", ...FADE_IN_SX }}>
                    Looking into it… this can take up to a minute.
                  </Typography>
                </RinRow>
              </>
            )}
          </Box>
        </Box>
      </Box>

      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        sx={{ px, pt: 1, pb: compact ? 1.5 : 2.5 }}
      >
        <Box sx={column}>
          {readOnly && (
            <Typography variant="caption" component="p" sx={{ mb: 1, color: "text.secondary" }}>
              {readOnly}
            </Typography>
          )}
          <RinComposer
            ref={inputRef}
            compact={compact}
            value={draft}
            disabled={busy}
            sending={Boolean(pending)}
            invalid={invalid}
            counter={counter}
            placeholder={
              busy && !pending ? "Another conversation is still being answered" : `Ask Rin about ${project.name}`
            }
            onChange={(event) => {
              setDraft(event.target.value);
              if (askError) clearAskError();
            }}
            onSend={send}
          />
          {(invalid || askError) && (
            <Typography variant="caption" component="p" role="alert" sx={{ mt: 0.75, color: "error.main" }}>
              {invalid || askError}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default ChatThread;
