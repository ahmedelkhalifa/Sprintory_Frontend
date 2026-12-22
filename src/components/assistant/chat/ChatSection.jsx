import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import SectionCard from "../../general/SectionCard";
import ConversationList from "./ConversationList";
import ChatThread from "./ChatThread";
import { DeleteConversationDialog, RenameConversationDialog } from "./ConversationDialogs";
import { useConversations } from "./useConversations";
import { useChatThread } from "./useChatThread";
import { useLatched } from "../../../hooks/useLatched";
import { PERMISSIONS } from "../../../constants/projects";
import { readOnlyChatText } from "../../../utils/assistantChat";
import { can } from "../../../utils/project";
import { isWorkspaceArchived } from "../../../utils/workspace";

// the open conversation lives in the url (?conversation=<id>), so a reload or a shared tab opens it again
const PARAM = "conversation";

// The Assistant page's chat (PMP-199 §14.5): the caller's conversations on the left, the open one on the right.
// A completed or archived project still answers, read-only: the backend proposes nothing there but reopening it.
// `workspace` builds the links of a proposal card; `onApplied` runs when one is applied, cancelled or fails, so the
// page can reload what the change touched
const ChatSection = ({ project, workspace, readOnly, onApplied }) => {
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
  // an expired or deleted conversation leaves the list; its message stays until another one is picked
  useEffect(() => {
    if (thread.missing && selectedId) remove(selectedId);
  }, [thread.missing, selectedId, remove]);

  return (
    <SectionCard title="Chat">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "260px minmax(0, 1fr)" },
          gridTemplateRows: { xs: "auto minmax(0, 1fr)", md: "minmax(0, 1fr)" },
          height: { xs: 720, md: 600 },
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
    </SectionCard>
  );
};

export default ChatSection;
