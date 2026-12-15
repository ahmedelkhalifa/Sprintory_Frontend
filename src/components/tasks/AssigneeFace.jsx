import { Avatar, Box, Tooltip } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import UserAvatar from "../general/UserAvatar";
import { memberLabel } from "../../utils/people";

// Compact group with a count and tooltip for overflow. Keep the dashed unassigned marker.
const AssigneeFace = ({ assignee, assignees, max = 3 }) => {
  const people = assignees ?? (assignee ? [assignee] : []);
  const visible = people.length > max ? people.slice(0, max - 1) : people;
  const overflow = people.length - visible.length;
  const ring = { border: "2px solid", borderColor: "background.paper", ml: "-6px", boxSizing: "content-box" };
  return (
    <Tooltip title={people.map(memberLabel).join(", ") || "Unassigned"}>
      <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
        {visible.map((person, i) => (
          <UserAvatar key={person.userId} user={person} size={24} sx={i ? ring : {}} />
        ))}
        {overflow > 0 && (
          <Avatar sx={{ ...ring, width: 24, height: 24, fontSize: 10, bgcolor: "action.selected", color: "text.primary" }}>+{overflow}</Avatar>
        )}
        {!people.length && (
          <Box sx={{ width: 24, height: 24, borderRadius: "50%", border: 1, borderStyle: "dashed",
            borderColor: "text.disabled", color: "text.disabled", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <PersonOutlineIcon sx={{ fontSize: 14 }} />
          </Box>
        )}
      </Box>
    </Tooltip>
  );
};

export default AssigneeFace;
