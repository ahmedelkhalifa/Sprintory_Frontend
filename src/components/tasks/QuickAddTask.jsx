import { Box, Button, MenuItem, TextField } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { TASK_TYPES } from "../../constants/tasks";
import { TASK_TITLE_MAX } from "../../utils/validation";
import { useQuickAddTask } from "./useQuickAddTask";

// "Create task" bar at the top of a Kanban board: pick a type, type a title, Enter (logic in useQuickAddTask).
// The backlog has its own row-shaped version, backlog/QuickAddRow.
const QuickAddTask = ({ projectId, onCreated }) => {
  const { title, setTitle, type, setType, message, submitting, handleSubmit } = useQuickAddTask(projectId, onCreated);

  return (
    <Box
      component="form"
      noValidate
      onSubmit={handleSubmit}
      sx={{ display: "flex", alignItems: "flex-start", gap: 1, px: { xs: 1.5, sm: 2 }, py: 1.5 }}
    >
      <TextField
        select
        size="small"
        value={type}
        onChange={(e) => setType(e.target.value)}
        slotProps={{ htmlInput: { "aria-label": "Task type" } }}
        sx={{ width: 112, flexShrink: 0 }}
      >
        {Object.values(TASK_TYPES).map(({ value, label, Icon, tone }) => (
          <MenuItem key={value} value={value}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Icon fontSize="small" sx={{ color: tone }} />
              {label}
            </Box>
          </MenuItem>
        ))}
      </TextField>
      <TextField
        size="small"
        fullWidth
        placeholder="What needs to be done?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={Boolean(message)}
        helperText={message}
        slotProps={{ htmlInput: { "aria-label": "New task title", maxLength: TASK_TITLE_MAX } }}
      />
      <Button type="submit" variant="outlined" startIcon={<AddIcon />} loading={submitting} sx={{ flexShrink: 0, height: 40 }}>
        Add
      </Button>
    </Box>
  );
};

export default QuickAddTask;
