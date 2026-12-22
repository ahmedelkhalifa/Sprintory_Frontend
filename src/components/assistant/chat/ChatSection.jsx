import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import ConversationList from "./ConversationList";
import ChatThread from "./ChatThread";
import { DeleteConversationDialog, RenameConversationDialog } from "./ConversationDialogs";
import { useConversations } from "./useConversations";
import { useChatThread } from "./useChatThread";
import { useLatched } from "../../../hooks/useLatched";
import { useFillViewport } from "../../../hooks/useFillViewport";
import { PERMISSIONS } from "../../../constants/projects";
import { readOnlyChatText } from "../../../utils/assistantChat";
import { can } from "../../../utils/project";
import { isWorkspaceArchived } from "../../../utils/workspace";

// the open conversation lives in the url (?conversation=<id>), so a reload or a shared tab opens it again
const PARAM = "conversation";

// Rin's page's chat (PMP-199 §14.5): the caller's conversations on the left, the open one in the middle and, on a wide
// screen, Rin's side panel (`aside`: Needs attention and Summaries) on the right, in one bordered surface that fills
// the rest of the screen, so the page itself never scrolls. A completed or archived project still answers, read-only:
// the backend proposes nothing there but reopening it.
// `workspace` builds the links of a proposal card; `onApplied` runs when one is applied, cancelled or fails, so the
// page can reload what the change touched; `onBusyChange(busy)` follows the question being answered
const ChatSection = ({ project, workspace, readOnly, onApplied, onBusyChange, aside }) => {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get(PARAM);
  const list = useConversations(project.id);
  const [dialog, setDialog] = useState(null);
  const shownDialog = useLatched(dialog);

  const select = useCallback(
    (id) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id) next.set(PARAM, id);
          else next.delete(PARAM);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const { upsert, remove } = list;
  const onConversation = useCallback(
    (conversation, { select: open }) => {
      upsert(conversation);
      if (open) select(conversation.id);
    },
    [upsert, select],
  );
  const onMissing = useCallback(
    (id) => {
      remove(id);
      if (id === selectedId) select(null);
    },
    [remove, select, selectedId],
  );
  const thread = useChatThread(project.id, selectedId, { onConversation, onMissing });
  const [fillRef, height] = useFillViewport(480);
  // the page's mark looks around while a question is being answered
  useEffect(() => {
    onBusyChange?.(thread.busy);
  }, [thread.busy, onBusyChange]);
  // an expired or deleted conversation leaves the list; its message stays until another one is picked
  useEffect(() => {
    if (thread.missing && selectedId) remove(selectedId);
  }, [thread.missing, selectedId, remove]);

  return (
    <Box component="section" aria-label="Chat with Rin">
      <Box
        ref={fillRef}
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: aside ? "232px minmax(0, 1fr) 360px" : "264px minmax(0, 1fr)" },
          gridTemplateRows: { xs: "auto minmax(0, 1fr)", md: "minmax(0, 1fr)" },
          height: height ?? 600,
          border: 1,
          borderColor: "divider",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <Box
          component="nav"
          aria-label="Conversations"
          sx={{
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            maxHeight: { xs: 220, md: "none" },
            // the width per breakpoint: a responsive `border` shorthand would reset the color
            borderStyle: "solid",
            borderColor: "divider",
            borderWidth: { xs: "0 0 1px", md: "0 1px 0 0" },
          }}
        >
          <ConversationList
            list={list}
            selectedId={selectedId}
            onSelect={select}
            onNew={() => select(null)}
            newDisabled={!selectedId || Boolean(thread.pending)}
            onRename={(conversation) => setDialog({ type: "rename", conversation })}
            onDelete={(conversation) => setDialog({ type: "delete", conversation })}
          />
        </Box>
        <ChatThread
          thread={thread}
          readOnly={
            readOnly
              ? readOnlyChatText({ canReopen: can(project, PERMISSIONS.ARCHIVE_PROJECT) && !isWorkspaceArchived(workspace) })
              : ""
          }
          project={project}
          workspace={workspace}
          onApplied={onApplied}
        />
        {aside && (
          <Box sx={{ minWidth: 0, minHeight: 0, borderLeft: 1, borderColor: "divider" }}>{aside}</Box>
        )}
      </Box>

      {shownDialog?.type === "rename" && (
        <RenameConversationDialog
          key={shownDialog.conversation.id}
          open={dialog?.type === "rename"}
          projectId={project.id}
          conversation={shownDialog.conversation}
          onClose={() => setDialog(null)}
          onRenamed={(conversation, goneId) => {
            if (conversation) upsert(conversation);
            else onMissing(goneId);
            setDialog(null);
          }}
        />
      )}
      {shownDialog?.type === "delete" && (
        <DeleteConversationDialog
          key={shownDialog.conversation.id}
          open={dialog?.type === "delete"}
          projectId={project.id}
          conversation={shownDialog.conversation}
          onClose={() => setDialog(null)}
          onDeleted={(id) => {
            onMissing(id);
            setDialog(null);
          }}
        />
      )}
    </Box>
  );
};

export default ChatSection;
