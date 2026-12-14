import { Box, CircularProgress, InputBase, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import Key from "../general/Key";
import TaskTypePicker from "../tasks/TaskTypePicker";
import { useQuickAddTask } from "../tasks/useQuickAddTask";
import { TASK_TITLE_MAX } from "../../utils/validation";
import { hoverTransition } from "../../theme/motion";

// The Kanban board's quick add, at the top of the first column, where a new task starts: the next card, not filled in
// yet. Type, title, Enter; the focus stays for the next one (useQuickAddTask). A long title wraps like a card's, so
// Enter is caught here rather than making a new line.
const QuickAddCard = ({ projectId, onCreated }) => {
  const { title, setTitle, type, setType, message, submitting, handleSubmit } = useQuickAddTask(projectId, onCreated);

  const handleKeyDown = (e) => {
    // isComposing: Enter is still picking a character of a typed-in script
    if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSubmit(e);
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={handleSubmit}
      sx={{
        px: 1.5,
        py: 0.5,
        border: "1px dashed",
        borderColor: "divider",
        borderRadius: 2,
        transition: hoverTransition("border-color"),
        "&:hover": { borderColor: "text.disabled" },
        "&:focus-within": { borderStyle: "solid", borderColor: "primary.main" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 32 }}>
        <AddIcon fontSize="small" sx={{ color: "text.secondary", flexShrink: 0 }} />
        <TaskTypePicker type={type} onChange={setType} />
        <InputBase
          multiline
          value={title}
          // pasted line breaks would stay in the title
          onChange={(e) => setTitle(e.target.value.replace(/\s*\n\s*/g, " "))}
          onKeyDown={handleKeyDown}
          placeholder="Add a task…"
          error={Boolean(message)}
          slotProps={{ input: { "aria-label": "New task title", maxLength: TASK_TITLE_MAX } }}
          sx={{ flex: 1, minWidth: 0, fontSize: 14, "& textarea::placeholder": { color: "text.secondary", opacity: 1 } }}
        />
        {submitting ? <CircularProgress size={14} aria-label="Adding task" /> : title.trim() && <Key>↵</Key>}
      </Box>
      {message && (
        <Typography variant="caption" color="error" role="alert" sx={{ display: "block", pb: 0.5 }}>
          {message}
        </Typography>
      )}
    </Box>
  );
};

export default QuickAddCard;
