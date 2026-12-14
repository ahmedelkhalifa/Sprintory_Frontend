import { useState } from "react";
import { ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import MoreButton from "../general/MoreButton";

// a team's "⋯" menu, for who manages teams
const TeamMenu = ({ teamName, onRename, onDelete }) => {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  const choose = (run) => () => {
    close();
    run();
  };

  return (
    <>
      <MoreButton label={`More actions for ${teamName}`} open={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)} />
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 180 } } }}
      >
        <MenuItem onClick={choose(onRename)}>
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Rename</ListItemText>
        </MenuItem>
        <MenuItem onClick={choose(onDelete)} sx={{ color: "error.main" }}>
          <ListItemIcon sx={{ color: "inherit" }}>
            <DeleteOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Delete team</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default TeamMenu;
