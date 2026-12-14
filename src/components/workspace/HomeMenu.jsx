import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import MoreButton from "../general/MoreButton";

// The home page's "⋯" menu for an admin: what's needed once in a while. The settings window goes back into the ⋯ button
// when it closes (ZoomFromTrigger).
const HomeMenu = ({ membersPath, onSettings }) => {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);

  return (
    <>
      <MoreButton label="More workspace actions" open={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)} />
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 208 } } }}
      >
        <MenuItem component={RouterLink} to={membersPath} onClick={close}>
          <ListItemIcon>
            <GroupOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Members</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            close();
            onSettings();
          }}
        >
          <ListItemIcon>
            <SettingsOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Workspace settings</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default HomeMenu;
