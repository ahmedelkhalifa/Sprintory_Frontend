import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Divider, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip } from "@mui/material";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import EventNoteOutlinedIcon from "@mui/icons-material/EventNoteOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import { hoverTransition, pressable } from "../../../theme/motion";

// The project header's "⋯" menu: everything that isn't Create task, in three groups. Invite (greyed out without the
// permission), Plan sprint (Scrum: a link to the Backlog, where sprints are planned) and Upload file (`uploadPath`:
// the Files tab, which opens its file picker; only for members who may upload, else not there); then the caller's project actions (projectActionsFor, the same rules as the projects list's ⋮ menu);
// then the Closure summary (a project that was completed, `closurePath`) and links to Settings → People and access and
// all of Settings, which everyone who can open the project may read.
// A window opened from here goes back into the ⋯ button when it closes (ZoomFromTrigger).
const ProjectActionsMenu = ({
  canInvite,
  onInvite,
  backlogPath,
  uploadPath,
  actions,
  onAction,
  peoplePath,
  settingsPath,
  closurePath,
}) => {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  const choose = (run) => {
    close();
    run();
  };

  return (
    <>
      <Tooltip title="More actions">
        <IconButton
          aria-label="More project actions"
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{
            // the same 32px box and hairline as the neutral outlined button
            width: 32,
            height: 32,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            color: "text.secondary",
            ...pressable(0.92, hoverTransition("background-color", "border-color", "color")),
            "&:hover": { bgcolor: "action.hover", borderColor: "text.disabled", color: "text.primary" },
          }}
        >
          <MoreHorizIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 232 } } }}
      >
        <MenuItem disabled={!canInvite} onClick={() => choose(onInvite)}>
          <ListItemIcon>
            <PersonAddAlt1OutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Invite members" secondary={canInvite ? undefined : "Needs member permission"} />
        </MenuItem>
        {backlogPath && (
          <MenuItem component={RouterLink} to={backlogPath} onClick={close}>
            <ListItemIcon>
              <EventNoteOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Plan sprint</ListItemText>
          </MenuItem>
        )}
        {uploadPath && (
          <MenuItem component={RouterLink} to={uploadPath} state={{ upload: true }} onClick={close}>
            <ListItemIcon>
              <UploadFileOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Upload file</ListItemText>
          </MenuItem>
        )}

        {actions.length > 0 && <Divider />}
        {actions.map(({ action, label, Icon, danger }) => (
          <MenuItem key={action} onClick={() => choose(() => onAction(action))} sx={danger ? { color: "error.main" } : undefined}>
            <ListItemIcon sx={danger ? { color: "error.main" } : undefined}>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{label === "Edit" ? "Edit project" : label}</ListItemText>
          </MenuItem>
        ))}

        <Divider />
        {closurePath && (
          <MenuItem component={RouterLink} to={closurePath} onClick={close}>
            <ListItemIcon>
              <FactCheckOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Closure summary</ListItemText>
          </MenuItem>
        )}
        <MenuItem component={RouterLink} to={peoplePath} onClick={close}>
          <ListItemIcon>
            <GroupOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>People and access</ListItemText>
        </MenuItem>
        <MenuItem component={RouterLink} to={settingsPath} onClick={close}>
          <ListItemIcon>
            <TuneOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>All settings</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default ProjectActionsMenu;
