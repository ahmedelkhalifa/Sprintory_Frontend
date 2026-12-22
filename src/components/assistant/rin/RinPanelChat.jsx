import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Divider, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import EditNoteRounded from "@mui/icons-material/EditNoteRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import OpenInFullRounded from "@mui/icons-material/OpenInFullRounded";
import ChatThread from "../chat/ChatThread";
import RinMark from "./RinMark";
import { useConversations } from "../chat/useConversations";
import { useChatThread } from "../chat/useChatThread";
import { TASKS_CHANGED } from "../../../api/tasksApi";
import { fromNow } from "../../../utils/format";
import { assistantPath } from "../../../utils/insight";
import { can, isProjectReadOnly } from "../../../utils/project";
import { isWorkspaceArchived } from "../../../utils/workspace";
import { RIN_NAME, conversationTime, readOnlyChatText } from "../../../utils/assistantChat";
import { changesProject } from "../../../utils/managementProposal";
import { PROPOSAL_STATUS } from "../../../utils/proposal";
import { PERMISSIONS } from "../../../constants/projects";
import { PROJECT_STATE_STALE_EVENT } from "../../../api/client";

const HEADER_ICON_SX = { width: 32, height: 32, borderRadius: "8px", color: "text.secondary" };

// The floating panel's chat with Rin about one project (the parent remounts it per project): a header with the project
// (a menu of the others), History, New, Open full page and Close, then the page's own ChatThread at the panel's size.
// The open conversation is `conversationId` in the parent, so it survives closing the panel and switching back.
const RinPanelChat = ({
  workspace,
  project,
  projects,
  onPickProject,
  conversationId,
  onSelectConversation,
  onBusyChange,
  onClose,
  fullScreen,
}) => {
  const navigate = useNavigate();
  const list = useConversations(project.id);
  const [historyMenu, setHistoryMenu] = useState(null);
  const [projectMenu, setProjectMenu] = useState(null);

  const { upsert, remove } = list;
  const onConversation = useCallback(
    (conversation, { select }) => {
      upsert(conversation);
      if (select) onSelectConversation(conversation.id);
    },
    [upsert, onSelectConversation],
  );
  const onMissing = useCallback(
    (id) => {
      remove(id);
      if (id === conversationId) onSelectConversation(null);
    },
    [remove, onSelectConversation, conversationId],
  );
  const thread = useChatThread(project.id, conversationId, { onConversation, onMissing });
  useEffect(() => {
    if (thread.missing && conversationId) remove(conversationId);
  }, [thread.missing, conversationId, remove]);
  useEffect(() => {
    onBusyChange(thread.busy);
  }, [thread.busy, onBusyChange]);

  const readOnly = isProjectReadOnly(project) || isWorkspaceArchived(workspace);
  const fullPage = () => {
    const path = assistantPath(workspace, project);
    navigate(conversationId ? `${path}?conversation=${conversationId}` : path);
    onClose();
  };
  // an applied proposal changed tasks: an open Board or Backlog of this project loads again; one that changed the
  // project itself (PMP-201: closed, reopened, renamed, its people) also reloads the open project page
  const applied = (proposal) => {
    window.dispatchEvent(new CustomEvent(TASKS_CHANGED, { detail: { projectId: project.id } }));
    if (proposal?.status === PROPOSAL_STATUS.APPLIED && changesProject(proposal)) {
      window.dispatchEvent(new Event(PROJECT_STATE_STALE_EVENT));
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, pl: 2, pr: 1, py: 1.25 }}>
        <RinMark size={32} thinking={thread.busy} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography id="rin-panel-title" variant="subtitle1" component="h2" sx={{ lineHeight: 1.2 }}>
            {RIN_NAME}
          </Typography>
          <Button
            size="small"
            color="inherit"
            endIcon={<ExpandMoreRounded />}
            disabled={thread.busy || projects.length < 2}
            aria-haspopup="menu"
            aria-label={`Project: ${project.name}. Change project`}
            onClick={(event) => setProjectMenu(event.currentTarget)}
            sx={{
              minHeight: 0,
              p: 0,
              px: 0.5,
              ml: -0.5,
              maxWidth: "100%",
              fontWeight: 400,
              color: "text.secondary",
              "&.Mui-disabled": { color: "text.secondary" },
              "& .MuiButton-endIcon": { ml: 0.25, display: projects.length < 2 ? "none" : undefined },
            }}
          >
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {project.name}
            </Box>
          </Button>
        </Box>
        <Tooltip title="Your conversations">
          <IconButton aria-label="Your conversations" aria-haspopup="menu" onClick={(e) => setHistoryMenu(e.currentTarget)} sx={HEADER_ICON_SX}>
            <HistoryRounded fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="New conversation">
          <span>
            <IconButton
              aria-label="New conversation"
              disabled={!conversationId || Boolean(thread.pending)}
              onClick={() => onSelectConversation(null)}
              sx={HEADER_ICON_SX}
            >
              <EditNoteRounded fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={`Open ${RIN_NAME}'s page`}>
          <IconButton aria-label={`Open ${RIN_NAME}'s page`} onClick={fullPage} sx={HEADER_ICON_SX}>
            <OpenInFullRounded fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Close">
          <IconButton aria-label={`Close ${RIN_NAME}`} onClick={onClose} sx={HEADER_ICON_SX}>
            <CloseRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Divider />

      <ChatThread
        compact
        thread={thread}
        readOnly={
          readOnly
            ? readOnlyChatText({ canReopen: can(project, PERMISSIONS.ARCHIVE_PROJECT) && !isWorkspaceArchived(workspace) })
            : ""
        }
        project={project}
        workspace={workspace}
        onApplied={applied}
        // a link in an answer opens its page; on a phone the panel covers it, so it steps aside
        onNavigate={fullScreen ? onClose : undefined}
      />

      <Menu
        anchorEl={projectMenu}
        open={Boolean(projectMenu)}
        onClose={() => setProjectMenu(null)}
        slotProps={{ paper: { sx: { maxHeight: 360, minWidth: 220 } } }}
      >
        {projects.map((p) => (
          <MenuItem
            key={p.id}
            selected={p.id === project.id}
            onClick={() => {
              setProjectMenu(null);
              if (p.id !== project.id) onPickProject(p);
            }}
          >
            <ListItemText primary={p.name} secondary={p.key} slotProps={{ secondary: { variant: "caption" } }} />
          </MenuItem>
        ))}
      </Menu>

      <Menu
        anchorEl={historyMenu}
        open={Boolean(historyMenu)}
        onClose={() => setHistoryMenu(null)}
        slotProps={{ paper: { sx: { maxHeight: 380, width: 300 } } }}
      >
        {list.conversations.length === 0 && (
          <MenuItem disabled>{list.loading ? "Loading…" : list.error || "No conversations yet."}</MenuItem>
        )}
        {list.conversations.map((conversation) => {
          const selected = conversation.id === conversationId;
          const when = conversationTime(conversation);
          return (
            <MenuItem
              key={conversation.id}
              selected={selected}
              onClick={() => {
                setHistoryMenu(null);
                onSelectConversation(conversation.id);
              }}
            >
              <ListItemIcon sx={{ visibility: selected ? "visible" : "hidden" }}>
                <CheckRounded fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={conversation.title}
                secondary={when ? fromNow(when) : null}
                slotProps={{ primary: { noWrap: true }, secondary: { variant: "caption" } }}
              />
            </MenuItem>
          );
        })}
        {list.hasMore && (
          <MenuItem onClick={list.loadMore} disabled={list.loading} sx={{ color: "primary.main" }}>
            Show more
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default RinPanelChat;
