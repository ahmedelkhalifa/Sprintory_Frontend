import { useState } from "react";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import ConfirmDialog from "../general/ConfirmDialog";
import UserAvatar from "../general/UserAvatar";
import RichText from "../editor/RichText";
import { formatDate, timeAgo } from "../../utils/format";
import { useLatched } from "../../hooks/useLatched";
import { hoverTransition } from "../../theme/motion";

// One chat message as a bubble, like most chat apps: the caller's own (`own`) on the right in light blue, without
// their avatar or name; everyone else's on the left in gray, with avatar and name. Then when, "(edited)", the text
// (or "Message deleted"), and Edit / Delete when the caller may (`canEdit`, `canDelete`), beside the bubble.
// Deleting asks first; a moderator deletes someone else's message.
const ChatMessage = ({ message, own, canEdit, canDelete, editing, highlighted, onEdit, onDelete }) => {
  const [confirming, setConfirming] = useState(false);
  const shownConfirming = useLatched(confirming || null);
  const author = message.authorName || "Former member";

  return (
    <Box
      component="li"
      id={`chat-message-${message.id}`}
      sx={{
        display: "flex",
        // own messages mirror the row: bubble on the right, its actions to its left
        flexDirection: own ? "row-reverse" : "row",
        gap: 1.25,
        alignItems: "flex-start",
        py: 0.75,
        px: 1.5,
        borderRadius: 1.5,
        bgcolor: editing || highlighted ? "action.selected" : "transparent",
        outline: highlighted ? "2px solid" : "none",
        outlineColor: "primary.main",
        "&:hover .chat-actions, &:focus-within .chat-actions": { opacity: 1 },
      }}
    >
      {!own && <UserAvatar user={{ userId: message.authorId, firstName: author }} size={32} />}
      <Box
        sx={{
          minWidth: 0,
          maxWidth: { xs: "85%", sm: "75%" },
          display: "flex",
          flexDirection: "column",
          alignItems: own ? "flex-end" : "flex-start",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap", mb: 0.5, px: 0.25 }}>
          {!own && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {author}
            </Typography>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            title={`${formatDate(message.createdAt)} ${new Date(message.createdAt).toLocaleTimeString()}`}
          >
            {timeAgo(message.createdAt)}
            {!message.deleted && message.editedAt && " (edited)"}
          </Typography>
        </Box>
        <Box
          sx={{
            maxWidth: "100%",
            px: 1.5,
            py: 1,
            borderRadius: 2,
            // the corner nearest the sender stays square, so the bubble points at its side
            ...(own ? { borderTopRightRadius: "2px" } : { borderTopLeftRadius: "2px" }),
            bgcolor: message.deleted ? "transparent" : own ? "navActive.background" : "action.hover",
            border: message.deleted ? 1 : 0,
            borderColor: "divider",
            overflowWrap: "anywhere",
          }}
        >
          {message.deleted ? (
            <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
              Message deleted
            </Typography>
          ) : (
            <RichText value={message.content} mentions={message.mentions} sx={{ typography: "body2" }} />
          )}
        </Box>
      </Box>
      {!message.deleted && (canEdit || canDelete) && (
        // shown on hover with a mouse, always on touch screens
        <Box className="chat-actions" sx={{ display: "flex", opacity: { xs: 1, md: editing ? 1 : 0 }, transition: hoverTransition("opacity") }}>
          {canEdit && (
            <Tooltip title="Edit">
              <IconButton size="small" aria-label="Edit message" onClick={() => onEdit(message)}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Delete">
              <IconButton size="small" aria-label="Delete message" onClick={() => setConfirming(true)}>
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      )}
      {shownConfirming && (
        <ConfirmDialog
          open={confirming}
          title="Delete this message?"
          message={
            own
              ? "It will show as “Message deleted” for everyone in the project."
              : `${author}'s message will show as “Message deleted” for everyone in the project.`
          }
          confirmLabel="Delete message"
          tone="danger"
          onConfirm={() => {
            setConfirming(false);
            onDelete(message.id);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </Box>
  );
};

export default ChatMessage;
