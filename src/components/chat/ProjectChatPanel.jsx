import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Chip, CircularProgress, Collapse, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, List, ListItemButton, ListItemText,
  Menu, MenuItem, Paper, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import TagIcon from "@mui/icons-material/Tag";
import ConfirmDialog from "../general/ConfirmDialog";
import { archiveChatChannel, createChatChannel, getChatChannels, markChatRead, renameChatChannel } from "../../api/chatApi";
import { useAsync } from "../../hooks/useAsync";
import { errorMessage } from "../../utils/apiError";
import ChatComposer from "./ChatComposer";
import ChatMessageList from "./ChatMessageList";
import { useAuth } from "../../context/AuthContext";
import { useProjectChat } from "../../hooks/useProjectChat";
import { canOpenProjectChat, canWriteChat, channelNameError, chatChannelSelection, CHAT_READ_CHANGED } from "../../utils/chat";
import { HEADER_HEIGHT } from "../../theme/layout";

// one project's live chat; remounted per project, so messages and the socket never leak between projects
const ChatSession = ({ project, workspace, embedded, channel, anchor, onLatest, onMetadata, initialDraft, onDraftChange }) => {
  const { user } = useAuth();
  const chat = useProjectChat(project.id, channel.id, user?.id, anchor, onMetadata);
  const [editing, setEditing] = useState(null);
  const [offlineError, setOfflineError] = useState("");
  const [dismissed, setDismissed] = useState(null); // the refused delete whose message was closed
  const [seenOwn, setSeenOwn] = useState(chat.own);
  const canWrite = channel.canPost && canWriteChat(project, workspace) && !anchor;
  const readTimer = useRef(null);
  const lastSent = useRef(0);
  const readAbort = useRef(null);
  const [readError, setReadError] = useState("");
  useEffect(() => () => {
    clearTimeout(readTimer.current);
    readAbort.current?.abort();
  }, []);
  const markSeen = useCallback((id) => {
    if (anchor || chat.status !== "connected" || chat.loading || chat.error ||
        id <= Math.max(channel.lastReadMessageId ?? 0, lastSent.current)) return;
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(async () => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      lastSent.current = id;
      readAbort.current?.abort();
      const controller = new AbortController();
      readAbort.current = controller;
      try {
        await markChatRead(project.id, channel.id, id, controller.signal);
        if (!controller.signal.aborted) {
          setReadError("");
          onMetadata();
          window.dispatchEvent(new Event(CHAT_READ_CHANGED));
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          lastSent.current = 0;
          setReadError(errorMessage(err, "Could not update unread messages."));
        }
      }
    }, 250);
  }, [anchor, chat.status, chat.loading, chat.error, channel.id, channel.lastReadMessageId, project.id, onMetadata]);

  // the edited (or deleted) message came back from the server: the edit is done
  if (chat.own !== seenOwn) {
    setSeenOwn(chat.own);
    if (editing && chat.own?.type !== "CREATED" && chat.own?.messageId === editing.id) setEditing(null);
  }

  // a refused delete (sends and edits show theirs under the composer)
  const deleteFailure = chat.failure && chat.failure.action !== "send" && chat.failure.action !== "edit" && chat.failure !== dismissed;

  const remove = (id) => {
    try {
      chat.deleteMessage(id);
      setOfflineError("");
    } catch (err) {
      setOfflineError(err.message);
    }
  };

  if (chat.status === "denied") {
    return <Alert severity="error">This channel or message does not exist, or you no longer have access.</Alert>;
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        ...(embedded ? { height: "100%", minHeight: 0 } : { height: { xs: "auto", md: `calc(100dvh - ${HEADER_HEIGHT + 243}px)` }, minHeight: { md: 420 } }),
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 0.5 }}>
        <TagIcon fontSize="small" color="action" />
        <Typography variant="subtitle1" fontWeight={700} noWrap>{channel.name}</Typography>
        {channel.archivedAt && <Chip label="Archived" size="small" />}
      </Box>
      {channel.archivedAt && <Alert severity="info">This channel is archived. Its history is read-only.</Alert>}
      {anchor && (
        <Alert severity="info" action={<Button size="small" onClick={onLatest}>Back to latest</Button>}>
          Viewing a message in history.
        </Alert>
      )}
      {readError && <Alert severity="warning" onClose={() => setReadError("")}>{readError}</Alert>}
      {chat.status !== "connected" && (
        <Alert severity="info" action={<Button color="inherit" size="small" onClick={chat.retry}>Retry</Button>}>
          {chat.status === "reconnecting" ? "Reconnecting to the chat..." : "Connecting to the chat..."}
        </Alert>
      )}
      {chat.error && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={chat.retry}>Retry</Button>}>
          {chat.error}
        </Alert>
      )}
      {deleteFailure && (
        <Alert severity="error" onClose={() => setDismissed(chat.failure)}>
          {chat.failure.message}
        </Alert>
      )}
      {offlineError && (
        <Alert severity="error" onClose={() => setOfflineError("")}>
          {offlineError}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ overflow: "hidden", flex: "1 1 auto", minHeight: { xs: 280, md: 160 }, display: "flex", flexDirection: "column" }}>
        <ChatMessageList
          messages={chat.messages}
          readOnly={!canWrite}
          targetId={anchor}
          onSeen={markSeen}
          project={project}
          workspace={workspace}
          userId={user?.id}
          loading={chat.loading}
          loadingOlder={chat.loadingOlder}
          hasMore={chat.hasMore}
          onLoadOlder={chat.loadOlder}
          editingId={editing?.id}
          onEdit={setEditing}
          onDelete={(id) => {
            if (editing?.id === id) setEditing(null);
            remove(id);
          }}
        />
      </Paper>

      <Box sx={{ flexShrink: 0 }}>
        <ChatComposer
          key={editing?.id ?? "new"}
          projectId={project.id}
          editMessage={editing}
          initialDraft={initialDraft}
          onDraftChange={onDraftChange}
          disabled={!canWrite}
          status={chat.status}
          failure={chat.failure}
          own={chat.own}
          onSend={chat.sendMessage}
          onEdit={chat.editMessage}
          onCancel={() => setEditing(null)}
        />
      </Box>
    </Box>
  );
};

// Channel navigation and management are shared by both entry points.
const ChannelPicker = ({ data, selected, onSelect, onChange, projectId, canManage }) => {
  const [archives, setArchives] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [menu, setMenu] = useState(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = (action, channel = null) => {
    setMenu(null);
    setError("");
    setName(channel?.name ?? "");
    setDialog({ action, channel });
  };
  const submit = async () => {
    if (!dialog || busy) return;
    const { action, channel } = dialog;
    if (action === "create" || action === "rename") {
      const validation = channelNameError(name);
      if (validation) { setError(validation); return; }
    }
    setBusy(true);
    setError("");
    try {
      if (action === "create") {
        const created = await createChatChannel(projectId, name.trim());
        // The channel list refreshes immediately; never fall back to another channel.
        onChange(created.id);
      } else {
        if (action === "rename") await renameChatChannel(projectId, channel.id, name.trim());
        else await archiveChatChannel(projectId, channel.id, action === "archive");
        onChange();
      }
      setDialog(null);
    } catch (err) {
      setError(errorMessage(err, "Could not change channel.", { CONFLICT: null }));
    } finally { setBusy(false); }
  };
  const renderRow = (channel) => (
    <Box key={channel.id} sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
      <ListItemButton selected={channel.id === selected?.id} onClick={() => onSelect(channel.id)}
        sx={{ minWidth: 0, px: 1, borderRadius: 1, gap: 0.75 }}>
        <TagIcon fontSize="small" color="action" />
        <ListItemText primary={channel.name} slotProps={{ primary: { noWrap: true, fontWeight: channel.unreadCount ? 700 : 500 } }}
          title={channel.name} />
        {channel.unreadCount > 0 && <Chip size="small" color="primary" label={channel.unreadCount > 99 ? "99+" : channel.unreadCount} />}
      </ListItemButton>
      {canManage && !channel.defaultChannel && (
        <IconButton size="small" aria-label={`Manage ${channel.name}`} onClick={(event) => setMenu({ element: event.currentTarget, channel })}>
          <MoreHorizIcon fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
  const archived = data.channels.filter((c) => c.archivedAt);
  return (
    <Paper variant="outlined" sx={{ width: { xs: "100%", md: 200 }, flexShrink: 0, maxHeight: { xs: 200, md: "none" },
      overflowY: "auto", p: 1, boxSizing: "border-box" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", px: 0.75 }}>
        <Typography variant="subtitle2">Channels</Typography>
        {canManage && <IconButton size="small" aria-label="Create channel" onClick={() => open("create")}><AddIcon fontSize="small" /></IconButton>}
      </Box>
      <List disablePadding aria-label="Active channels">{data.channels.filter((c) => !c.archivedAt).map(renderRow)}</List>
      {archived.length > 0 && <>
        <Divider sx={{ my: 1 }} />
        <Button size="small" color="inherit" endIcon={<ExpandMoreIcon sx={{ transform: archives ? "rotate(180deg)" : "none" }} />}
          onClick={() => setArchives(!archives)}>Archived ({archived.length})</Button>
        <Collapse in={archives || Boolean(selected?.archivedAt)}><List disablePadding aria-label="Archived channels">{archived.map(renderRow)}</List></Collapse>
      </>}
      <Menu anchorEl={menu?.element} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {menu?.channel.archivedAt
          ? <MenuItem onClick={() => open("restore", menu.channel)}>Restore</MenuItem>
          : [
              <MenuItem key="rename" onClick={() => open("rename", menu.channel)}>Rename</MenuItem>,
              <MenuItem key="archive" onClick={() => open("archive", menu.channel)}>Archive</MenuItem>,
            ]}
      </Menu>
      {dialog && ["create", "rename"].includes(dialog.action) && (
        <Dialog open onClose={busy ? undefined : () => setDialog(null)} fullWidth maxWidth="xs">
          <DialogTitle>{dialog.action === "create" ? "Create channel" : "Rename channel"}</DialogTitle>
          <DialogContent>
            <TextField autoFocus fullWidth margin="dense" size="small" label="Channel name" value={name}
              onChange={(e) => { setName(e.target.value); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
              disabled={busy} error={Boolean(error)} helperText={error || "Up to 60 characters"} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialog(null)} disabled={busy}>Cancel</Button>
            <Button variant="contained" loading={busy} disabled={!name.trim()} onClick={submit}>{dialog.action === "create" ? "Create" : "Save"}</Button>
          </DialogActions>
        </Dialog>
      )}
      {dialog && ["archive", "restore"].includes(dialog.action) && (
        <ConfirmDialog title={dialog.action === "archive" ? `Archive #${dialog.channel.name}?` : `Restore #${dialog.channel.name}?`}
          message={dialog.action === "archive" ? "The message history is kept, but the channel becomes read-only." : "Members will be able to post messages again."}
          tone={dialog.action === "archive" ? "warning" : undefined} confirmLabel={dialog.action === "archive" ? "Archive" : "Restore"}
          loading={busy} error={error} onConfirm={submit} onClose={() => setDialog(null)} />
      )}
    </Paper>
  );
};

const ChannelChat = ({ project, workspace, embedded }) => {
  const [params, setParams] = useSearchParams();
  const state = useAsync((signal) => getChatChannels(project.id, signal), [project.id],
    { fallback: "Couldn't load channels." });
  const [drafts, setDrafts] = useState({});
  const refreshTimer = useRef(null);
  const refresh = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(state.reload, 100);
  }, [state.reload]);
  useEffect(() => {
    window.addEventListener("focus", refresh);
    window.addEventListener(CHAT_READ_CHANGED, refresh);
    return () => {
      clearTimeout(refreshTimer.current);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(CHAT_READ_CHANGED, refresh);
    };
  }, [refresh]);
  const select = useCallback((id) => {
    setParams({ channelId: String(id) });
  }, [setParams]);
  const { channel, anchor, invalid } = chatChannelSelection(state.data, params);
  const channelId = channel?.id;
  const draftChange = useCallback((doc) => {
    if (channelId != null) setDrafts((prev) => prev[channelId] === doc ? prev : { ...prev, [channelId]: doc });
  }, [channelId]); // stable across unread-count refreshes
  if (!state.data) {
    return state.error ? <Alert severity="error" action={<Button onClick={state.reload}>Retry</Button>}>{state.error}</Alert>
      : <Box sx={{ p: 4, textAlign: "center" }}><CircularProgress size={26} /></Box>;
  }
  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: 1.5, height: embedded ? "100%" : "auto", minHeight: 0 }}>
      <ChannelPicker data={state.data} selected={invalid ? null : channel} onSelect={select} projectId={project.id}
        canManage={state.data.canManage} onChange={(id) => { if (id != null) select(id); state.reload(); }} />
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        {!channel && state.loading && !invalid ? <CircularProgress size={24} /> : invalid || !channel ? <Alert severity="info">Chat channel or message not found.</Alert> : (
          <ChatSession key={`${project.id}:${channel.id}:${anchor ?? "latest"}`} project={project} workspace={workspace}
            embedded={embedded} channel={channel} anchor={anchor} onLatest={() => select(channel.id)} onMetadata={refresh}
            initialDraft={drafts[channel.id]} onDraftChange={draftChange} />
        )}
      </Box>
    </Box>
  );
};

// A project's chat (backend project-chat-docs.md), in the project's Chat tab and on the workspace Chats page
// (`embedded`: that page sets the height). Members only, Viewers read; others get a short note instead.
const ProjectChatPanel = ({ project, workspace, embedded = false }) => {
  if (!canOpenProjectChat(project)) {
    return <Alert severity="info">Only the project's members can use its chat.</Alert>;
  }
  return <ChannelChat key={project.id} project={project} workspace={workspace} embedded={embedded} />;
};

export default ProjectChatPanel;
