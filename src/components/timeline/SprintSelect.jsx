import { useState } from "react";
import { Box, Button, Divider, ListItemIcon, Menu, MenuItem, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { SPRINT_STATUS } from "../../constants/tasks";

// one line of the menu: a check when picked, the name, the sprint's state on the right (only the running one in color)
const Option = ({ selected, label, status, onClick }) => (
  <MenuItem selected={selected} onClick={onClick}>
    <ListItemIcon>{selected && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
    <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
      {label}
    </Box>
    {status && (
      <Typography variant="caption" component="span" sx={{ ml: 2, color: status === SPRINT_STATUS.ACTIVE ? status.tone : "text.secondary" }}>
        {status.label}
      </Typography>
    )}
  </MenuItem>
);

// Which sprint the Timeline shows (Scrum), first on its toolbar: "Sprint 3 ▾" with All sprints, then `sprints`
// (active, planned, ended: sprintFilterSprints). `value` is a sprint's id, or null for every sprint. `loading`
// holds the button's place until the running sprint is known; a project without sprints has no button
const SprintSelect = ({ value, sprints, loading, onChange }) => {
  const [anchor, setAnchor] = useState(null);
  if (!loading && value === null && sprints.length === 0) return null;

  const pick = (next) => {
    setAnchor(null);
    if (next !== value) onChange(next);
  };
  const name = sprints.find((sprint) => sprint.id === value)?.name;
  const label = value === null && !loading ? "All sprints" : (name ?? "Sprint");

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        endIcon={<KeyboardArrowDownIcon />}
        disabled={loading}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-label={`Sprint: ${label}`}
        sx={{ height: 40, maxWidth: 220, fontWeight: 600 }}
      >
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {label}
        </Box>
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { mt: 0.75, minWidth: 240, maxWidth: 360, maxHeight: 420 } } }}
      >
        <Option selected={value === null} label="All sprints" onClick={() => pick(null)} />
        {sprints.length > 0 && <Divider />}
        {sprints.map((sprint) => (
          <Option
            key={sprint.id}
            selected={sprint.id === value}
            label={sprint.name}
            status={SPRINT_STATUS[sprint.status]}
            onClick={() => pick(sprint.id)}
          />
        ))}
      </Menu>
    </>
  );
};

export default SprintSelect;
