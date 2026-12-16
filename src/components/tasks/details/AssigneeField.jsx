import { useState } from "react";
import { Box, Button, ButtonBase, Link, Popover, Typography } from "@mui/material";
import AssigneeFace from "../AssigneeFace";
import AssigneePicker from "../AssigneePicker";
import { useAuth } from "../../../context/AuthContext";
import { memberLabel } from "../../../utils/people";
import { hoverTransition, pressable } from "../../../theme/motion";

// A task's equal assignees: edit a draft selection and apply it as one change. Read-only when disabled.
const AssigneeField = ({ id, projectId, value, people, disabled, onChange }) => {
  const { user } = useAuth();
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState([]);
  // the caller as a member: from the list, else from their own account (the backend checks they're in the project)
  const me =
    user &&
    (people.find((person) => person.userId === user.id) ?? {
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    });
  const name = value.map(memberLabel).join(", ") || "Unassigned";

  const pick = () => {
    setAnchor(null);
    onChange(draft);
  };

  return (
    <Box>
      <ButtonBase
        id={id}
        disabled={disabled}
        onClick={(e) => { setDraft(value); setAnchor(e.currentTarget); }}
        aria-label={`Assignees: ${name}`}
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
        <AssigneeFace assignees={value} />
        <Typography noWrap color={value.length ? "text.primary" : "text.secondary"}>
          {name}
        </Typography>
      </ButtonBase>
      {!disabled && me && !value.some((person) => person.userId === me.userId) && (
        <Link component="button" type="button" underline="hover" onClick={() => onChange([...value, me])} sx={{ display: "block", fontWeight: 600 }}>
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
        <AssigneePicker multiple id={`${id}-picker`} projectId={projectId} value={draft} onChange={setDraft} />
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1 }}>
          <Button onClick={() => setAnchor(null)}>Cancel</Button><Button variant="contained" onClick={pick}>Apply</Button>
        </Box>
      </Popover>
    </Box>
  );
};

export default AssigneeField;
