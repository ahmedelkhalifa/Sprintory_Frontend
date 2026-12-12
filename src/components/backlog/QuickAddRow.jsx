import { useState } from "react";
import { Box, CircularProgress, IconButton, InputBase, ListItemIcon, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import Key from "../general/Key";
import { useQuickAddTask } from "../tasks/useQuickAddTask";
import { TASK_TYPES } from "../../constants/tasks";
import { TASK_TITLE_MAX } from "../../utils/validation";
import { GUTTER, ROW_GAP, ROW_HEIGHT } from "./rowLayout";

// The backlog's quick add, shaped like a task row so it reads as the next row: "+" in the handle's slot, the type as
// a small icon picker in the type column, then the title, typed straight into the row. Enter adds the task and keeps
// the focus for the next one (useQuickAddTask); the error shows under the title.
const QuickAddRow = ({ projectId, onCreated }) => {
  const { title, setTitle, type, setType, message, submitting, handleSubmit } = useQuickAddTask(projectId, onCreated);
  const [typeAnchor, setTypeAnchor] = useState(null);
  const current = TASK_TYPES[type] ?? TASK_TYPES.STORY;

  const pickType = (value) => {
    setTypeAnchor(null);
    setType(value);
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit} sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: ROW_GAP, minHeight: ROW_HEIGHT, pr: 1.5 }}>
        {/* the gutter, then the type icon right at its edge: the row's gap doesn't count there */}
        <Box
          sx={{ width: GUTTER, mr: -ROW_GAP, flexShrink: 0, display: "flex", justifyContent: "center", color: "text.secondary" }}
        >
          <AddIcon fontSize="small" />
        </Box>
        {/* 28px to click, but only the icon's 20px in the row, so the title lines up with the rows' keys */}
        <Tooltip title={`Type: ${current.label}`}>
          <IconButton
            aria-label={`Task type: ${current.label}`}
            aria-haspopup="menu"
            aria-expanded={Boolean(typeAnchor)}
            onClick={(e) => setTypeAnchor(e.currentTarget)}
            sx={{ width: 28, height: 28, p: 0, mx: "-4px", flexShrink: 0 }}
          >
            <current.Icon fontSize="small" sx={{ color: current.tone }} />
          </IconButton>
        </Tooltip>
        <InputBase
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task…"
          error={Boolean(message)}
          slotProps={{ input: { "aria-label": "New task title", maxLength: TASK_TITLE_MAX } }}
          sx={{
            flex: 1,
            minWidth: 0,
            fontSize: 14,
            "& input::placeholder": { color: "text.secondary", opacity: 1 },
          }}
        />
        {submitting ? (
          <CircularProgress size={14} aria-label="Adding task" />
        ) : (
          title.trim() && (
            <Typography
              variant="caption"
              color="text.secondary"
              aria-hidden
              sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 0.5, whiteSpace: "nowrap" }}
            >
              <Key>↵</Key> to add
            </Typography>
          )
        )}
      </Box>
      {message && (
        // under the title: the 36px gutter, the 20px type icon and the 12px gap
        <Typography variant="caption" color="error" role="alert" sx={{ display: "block", pb: 1, pl: "68px" }}>
          {message}
        </Typography>
      )}

      <Menu anchorEl={typeAnchor} open={Boolean(typeAnchor)} onClose={() => setTypeAnchor(null)} slotProps={{ paper: { sx: { minWidth: 160 } } }}>
        {Object.values(TASK_TYPES).map(({ value, label, Icon, tone }) => (
          <MenuItem key={value} onClick={() => pickType(value)}>
            <ListItemIcon>
              <Icon fontSize="small" sx={{ color: tone }} />
            </ListItemIcon>
            <Box sx={{ flexGrow: 1 }}>{label}</Box>
            {value === type && <CheckRoundedIcon fontSize="small" color="primary" />}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
};

export default QuickAddRow;
