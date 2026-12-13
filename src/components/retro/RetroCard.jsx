import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, Link, ListItemIcon, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddTaskIcon from "@mui/icons-material/AddTask";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import UserAvatar from "../general/UserAvatar";
import RichText from "../editor/RichText";
import StatusIcon from "../tasks/StatusIcon";
import RetroCardForm from "./RetroCardForm";
import RetroVoteButton from "./RetroVoteButton";
import { TASK_STAGES } from "../../constants/tasks";
import { formatDate, timeAgo } from "../../utils/format";
import { actionFill, cardActions, votesText } from "../../utils/retro";
import { taskPath } from "../../utils/task";
import { hoverTransition } from "../../theme/motion";

const controlSx = { width: 28, height: 28, p: 0 };

// the card's controls show while it's hovered or has the focus, and while its menu is open. They lie over the end of the
// author's line, so a narrow card doesn't keep an empty place for them; on touch screens they always show, beside it
const controlsSx = {
  position: "absolute",
  top: 0,
  bottom: 0,
  right: 0,
  display: "flex",
  alignItems: "center",
  pl: 1,
  bgcolor: "background.paper",
  opacity: 0,
  transition: hoverTransition("opacity"),
  ".retro-card:hover &, .retro-card:focus-within &, &:has([aria-expanded='true'])": { opacity: 1 },
  "@media (hover: none)": { position: "static", flexShrink: 0, pl: 0, opacity: 1 },
};

const madeSx = { display: "flex", alignItems: "center", gap: 0.75, width: "fit-content", maxWidth: "100%", color: "text.secondary" };

// a task made from the card, with its status now; a deleted one has only its key left
const MadeAction = ({ task, workspace, project }) => {
  if (task.deleted) {
    return (
      <Typography variant="caption" sx={madeSx}>
        <s>{task.key}</s> Deleted task
      </Typography>
    );
  }
  const stage = TASK_STAGES[task.statusCategory] ?? TASK_STAGES.TODO;
  return (
    <Link component={RouterLink} to={taskPath(workspace, project, task.id)} variant="caption" underline="hover" sx={madeSx}>
      <StatusIcon fill={actionFill(task.statusCategory)} tone={stage.tone} size={12} />
      <Box component="span" sx={{ flexShrink: 0, fontWeight: 500 }}>
        {task.key}
      </Box>
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {task.statusName}
      </Box>
    </Link>
  );
};

// One card: the text first, the tasks made from it, then one gray line with who wrote it (retros aren't anonymous),
// when, and its votes, as a button for whoever may vote (the retro's `canContribute`). On hover "Make action" for
// managers (`canManage`) and a menu with Edit and Delete, by the backend's `canEdit` / `canDelete`.
// `onEdit(itemId, body)` answers an error text or null; `onDelete(item)` asks first; `onMakeAction(item)` opens the
// window.
const RetroCard = ({ item, retro, workspace, project, onEdit, onDelete, onVote, onMakeAction }) => {
  const [editing, setEditing] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const name = item.author?.name || "Deleted user";
  const made = cardActions(retro.actions, item.id);
  const hasMenu = item.canEdit || item.canDelete;

  const saveEdit = async (body) => {
    const failure = body === item.body ? null : await onEdit(item.id, body);
    if (!failure) setEditing(false);
    return failure;
  };

  const choose = (action) => {
    setAnchor(null);
    action();
  };

  // the editor takes the card's place: it's a box of its own
  if (editing) {
    return (
      <Box component="li">
        <RetroCardForm
          projectId={retro.projectId}
          initial={item.body}
          saveLabel="Save"
          ariaLabel="Card text"
          locked={!item.canEdit}
          onSave={saveEdit}
          onCancel={() => setEditing(false)}
        />
      </Box>
    );
  }

  return (
    <Box
      component="li"
      className="retro-card"
      sx={{
        px: 1.5,
        pt: 1.5,
        pb: 1,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        boxShadow: 1,
        transition: hoverTransition("border-color"),
        "&:hover": { borderColor: (theme) => alpha(theme.palette.text.primary, 0.3) },
      }}
    >
      <RichText value={item.body} mentions={item.mentions} sx={{ typography: "body2" }} />
      {made.length > 0 && (
        <Box sx={{ mt: 0.75, display: "grid", gap: 0.25 }}>
          {made.map(({ id, task }) => (
            <MadeAction key={id} task={task} workspace={workspace} project={project} />
          ))}
        </Box>
      )}

      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 0.75 }}>
        <Box sx={{ position: "relative", display: "flex", alignItems: "center", flexGrow: 1, minWidth: 0, height: 28 }}>
          <Box
            title={`${name}, ${formatDate(item.createdAt)} ${new Date(item.createdAt).toLocaleTimeString()}`}
            sx={{ display: "flex", alignItems: "center", flexGrow: 1, minWidth: 0, color: "text.secondary" }}
          >
            <UserAvatar user={{ userId: item.author?.id, firstName: name }} size={20} sx={{ mr: 0.75, flexShrink: 0 }} />
            {/* a long name is cut, never the time */}
            <Typography variant="caption" noWrap sx={{ minWidth: 0 }}>
              {name}
            </Typography>
            <Typography variant="caption" sx={{ flexShrink: 0, whiteSpace: "pre" }}>
              {` · ${timeAgo(item.createdAt)}${item.editedAt ? " (edited)" : ""}`}
            </Typography>
          </Box>
          {(retro.canManage || hasMenu) && (
            <Box sx={controlsSx}>
              {retro.canManage && (
                <Tooltip title="Make action">
                  <IconButton size="small" aria-label="Make action" onClick={() => onMakeAction(item)} sx={controlSx}>
                    <AddTaskIcon sx={{ fontSize: 17 }} />
                  </IconButton>
                </Tooltip>
              )}
              {hasMenu && (
                <IconButton
                  size="small"
                  aria-label="Card actions"
                  aria-haspopup="menu"
                  aria-expanded={anchor ? "true" : undefined}
                  onClick={(e) => setAnchor(e.currentTarget)}
                  sx={controlSx}
                >
                  <MoreHorizIcon sx={{ fontSize: 18 }} />
                </IconButton>
              )}
            </Box>
          )}
        </Box>
        {retro.canContribute ? (
          <RetroVoteButton item={item} votesLeft={retro.votesLeft} onVote={onVote} />
        ) : (
          item.voteCount > 0 && (
            <Typography variant="caption" sx={{ ml: 0.5, flexShrink: 0, color: "text.secondary" }}>
              {votesText(item.voteCount)}
            </Typography>
          )
        )}
      </Box>

      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {item.canEdit && (
          <MenuItem onClick={() => choose(() => setEditing(true))}>
            <ListItemIcon>
              <EditOutlinedIcon fontSize="small" />
            </ListItemIcon>
            Edit card
          </MenuItem>
        )}
        {item.canDelete && (
          <MenuItem onClick={() => choose(() => onDelete(item))} sx={{ color: "error.main" }}>
            <ListItemIcon sx={{ color: "inherit" }}>
              <DeleteOutlineIcon fontSize="small" />
            </ListItemIcon>
            Delete card
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default RetroCard;
