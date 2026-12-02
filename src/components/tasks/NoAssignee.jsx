import { Box } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";

// the empty dashed circle for "unassigned", the size of the avatar it stands for
const NoAssignee = ({ size = 26 }) => (
  <Box
    sx={{
      width: size,
      height: size,
      flexShrink: 0,
      borderRadius: "50%",
      border: 1,
      borderStyle: "dashed",
      borderColor: "text.disabled",
      color: "text.disabled",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <PersonOutlineIcon sx={{ fontSize: Math.round(size * 0.6) }} />
  </Box>
);

export default NoAssignee;
