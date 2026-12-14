import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ButtonBase, Divider, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import { CheckRounded, UnfoldMoreRounded } from "@mui/icons-material";
import { useWorkspaces } from "../../context/WorkspaceContext";
import { initials } from "../../utils/people";
import { workspacePath } from "../../utils/workspace";
import { hoverTransition, pressable } from "../../theme/motion";

// a small tile with the initials: only an outline and gray letters, as quiet as the outlined icons under it
const badgeSx = {
  width: 24,
  height: 24,
  borderRadius: 1.5,
  flexShrink: 0,
  boxSizing: "border-box",
  border: 1,
  borderColor: "text.disabled",
  color: "text.secondary",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  // a button does not pass the page's font on
  fontFamily: "fontFamily",
  fontWeight: 600,
  fontSize: 11,
};

// sidebar dropdown that shows the current workspace and switches to another one: a plain row like the nav items.
// compact: the collapsed sidebar's version, only the badge (the name moves to a tooltip).
// px 1.5 inside the sidebar's px 1 puts the tile's centre at 32px, the middle of the rail, so it doesn't move
const WorkspaceSwitcher = ({ compact = false }) => {
  const navigate = useNavigate();
  const { workspaces, current } = useWorkspaces();
  const [anchor, setAnchor] = useState(null);
  const name = current ? current.name : "Select workspace";

  const go = (path) => {
    setAnchor(null);
    navigate(path);
  };

  return (
    <>
      <Tooltip title={compact ? name : ""} placement="right">
        <ButtonBase
          onClick={(e) => setAnchor(e.currentTarget)}
          aria-label={compact ? `Workspace: ${name}` : undefined}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          sx={{
            width: "100%",
            minHeight: 36,
            px: 1.5,
            py: 0.5,
            borderRadius: 2,
            textAlign: "left",
            justifyContent: "flex-start",
            gap: 1.25,
            color: "text.primary",
            ...pressable(0.98, hoverTransition("background-color")),
            "&:hover, &[aria-expanded='true']": { bgcolor: "action.hover" },
          }}
        >
          <Box sx={badgeSx}>{current ? initials(current.name) : "?"}</Box>
          {!compact && (
            <>
              <Typography noWrap sx={{ minWidth: 0, flexGrow: 1, fontSize: 14, fontWeight: 600 }}>{name}</Typography>
              <UnfoldMoreRounded sx={{ fontSize: 16, color: "text.secondary" }} />
            </>
          )}
        </ButtonBase>
      </Tooltip>

      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        // the rail's menu opens beside it instead of over the page edge
        anchorOrigin={compact ? { vertical: "top", horizontal: "right" } : undefined}
        slotProps={{ paper: { sx: { minWidth: 220, mt: compact ? 0 : 0.5, ml: compact ? 1 : 0 } } }}
      >
        {workspaces.map((w) => (
          <MenuItem key={w.id} onClick={() => go(workspacePath(w))} sx={{ gap: 1.5 }}>
            <Box sx={badgeSx}>{initials(w.name)}</Box>
            <Typography noWrap sx={{ flexGrow: 1 }}>{w.name}</Typography>
            {w.id === current?.id && <CheckRounded fontSize="small" color="primary" />}
          </MenuItem>
        ))}
        {workspaces.length > 0 && <Divider />}
        <MenuItem onClick={() => go("/workspaces")}>All workspaces</MenuItem>
      </Menu>
    </>
  );
};

export default WorkspaceSwitcher;
