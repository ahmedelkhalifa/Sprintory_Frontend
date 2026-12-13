import { Box, Tooltip } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import UserAvatar from "../general/UserAvatar";
import { memberLabel } from "../../utils/people";

// who has the task: their face, or a dashed ring for nobody
const AssigneeFace = ({ assignee }) => (
  <Tooltip title={assignee ? memberLabel(assignee) : "Unassigned"}>
    {/* the Box holds the tooltip's ref, which UserAvatar doesn't pass on */}
    <Box sx={{ display: "flex", flexShrink: 0 }}>
      {assignee ? (
        <UserAvatar user={assignee} size={24} />
      ) : (
        <Box
          sx={{
            width: 24,
            height: 24,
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
          <PersonOutlineIcon sx={{ fontSize: 14 }} />
        </Box>
      )}
    </Box>
  </Tooltip>
);

export default AssigneeFace;
