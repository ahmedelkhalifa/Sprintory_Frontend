import { useState } from "react";
import { Box, IconButton, ListItemIcon, Menu, MenuItem, Tooltip } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { TASK_TYPES } from "../../constants/tasks";

// A quick add's task type as its icon alone, which opens the choices (the backlog's "Add a task…" row and the Kanban
// board's). 28px to click, but only the icon's 20px in the row, so the title after it lines up with the rows below.
const TaskTypePicker = ({ type, onChange }) => {
  const [anchor, setAnchor] = useState(null);
  const current = TASK_TYPES[type] ?? TASK_TYPES.STORY;

  const pick = (value) => {
    setAnchor(null);
    onChange(value);
  };

  return (
    <>
      <Tooltip title={`Type: ${current.label}`}>
        <IconButton
          aria-label={`Task type: ${current.label}`}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ width: 28, height: 28, p: 0, mx: "-4px", flexShrink: 0 }}
        >
          <current.Icon fontSize="small" sx={{ color: current.tone }} />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { minWidth: 160 } } }}>
        {Object.values(TASK_TYPES).map(({ value, label, Icon, tone }) => (
          <MenuItem key={value} onClick={() => pick(value)}>
            <ListItemIcon>
              <Icon fontSize="small" sx={{ color: tone }} />
            </ListItemIcon>
            <Box sx={{ flexGrow: 1 }}>{label}</Box>
            {value === type && <CheckRoundedIcon fontSize="small" color="primary" />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default TaskTypePicker;
