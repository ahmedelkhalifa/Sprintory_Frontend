import { useState } from "react";
import { Box, ButtonBase, Link, Popover, Typography } from "@mui/material";
import UserAvatar from "../../general/UserAvatar";
import AssigneePicker from "../AssigneePicker";
import NoAssignee from "../NoAssignee";
import { useAuth } from "../../../context/AuthContext";
import { memberLabel } from "../../../utils/people";
import { hoverTransition, pressable } from "../../../theme/motion";

// A task's assignee in its Details, like Jira: the avatar and name as text; a click opens the people picker, and
// "Assign to me" shows while nobody is assigned. `value` is a member or null, `people` the members already loaded
// (to find the caller); `onChange(member | null)`. Read-only when `disabled`.
const AssigneeField = ({ id, projectId, value, people, disabled, onChange }) => {
  const { user } = useAuth();
  const [anchor, setAnchor] = useState(null);
  // the caller as a member: from the list, else from their own account (the backend checks they're in the project)
  const me =
    user &&
    (people.find((person) => person.userId === user.id) ?? {
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    });
  const name = value ? memberLabel(value) : "Unassigned";

  const pick = (member) => {
    setAnchor(null);
    onChange(member);
  };

  return (
    <Box>
      <ButtonBase
        id={id}
        disabled={disabled}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-label={`Assignee: ${name}`}
        sx={{
          display: "flex",
          justifyContent: "flex-start",
          alignItems: "center",
          gap: 1,
          maxWidth: "100%",
          px: 1,
          py: 0.75,
          mx: -1,
          borderRadius: 1.5,
          ...pressable(0.98, hoverTransition("background-color")),
          "&:hover": { bgcolor: "action.hover" },
          "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
        }}
      >
        {value ? <UserAvatar user={value} size={26} /> : <NoAssignee />}
        <Typography noWrap color={value ? "text.primary" : "text.secondary"}>
          {name}
        </Typography>
      </ButtonBase>
      {!value && !disabled && me && (
        <Link component="button" type="button" underline="hover" onClick={() => onChange(me)} sx={{ display: "block", fontWeight: 600 }}>
          Assign to me
        </Link>
      )}

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { p: 1.5, width: 300 } } }}
      >
        <AssigneePicker id={`${id}-picker`} label="Assignee" projectId={projectId} value={value} onChange={pick} />
      </Popover>
    </Box>
  );
};

export default AssigneeField;
