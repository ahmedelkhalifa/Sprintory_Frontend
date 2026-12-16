import { Box } from "@mui/material";
import { initials } from "../../utils/people";
import { usePicture } from "../../hooks/usePicture";

// A workspace's tile: the logo its admins uploaded (images-docs.md, filling the tile), else the initials in the
// look the place gives (`tileSx`: the sidebar's outlined tile, the Workspaces page's tinted one). `size` in px
const WorkspaceAvatar = ({ workspace, size, radius = 1.5, tileSx }) => {
  const logo = usePicture("workspace", workspace?.id);
  const box = { width: size, height: size, borderRadius: radius, flexShrink: 0, boxSizing: "border-box" };

  if (logo) {
    return (
      <Box
        component="img"
        src={logo}
        alt=""
        sx={{ ...box, display: "block", objectFit: "cover", border: 1, borderColor: "divider", bgcolor: "background.paper" }}
      />
    );
  }
  return (
    <Box sx={{ ...box, display: "flex", alignItems: "center", justifyContent: "center", ...tileSx }}>
      {workspace ? initials(workspace.name) : "?"}
    </Box>
  );
};

export default WorkspaceAvatar;
