import { Box } from "@mui/material";
import { TASK_STAGES } from "../../constants/tasks";

// a project's tasks per stage as one stacked bar, in board order (`board` is a boardSummary from utils/myWork.js;
// the counts are written next to it, so the bar itself is hidden from screen readers). An empty board keeps a plain
// gray track.
// `progress` draws it as a progress bar instead: done fills from the left, then in progress, and
// what's left is the light track; `height` makes it taller where it leads.
const StageBar = ({ board, progress = false, height = 6 }) => {
  const stages = Object.values(TASK_STAGES).filter((stage) => board[stage.value] > 0);
  const colorOf = (stage) => (progress && stage.value === "TODO" ? "action.selected" : stage.bar);

  return (
    <Box
      aria-hidden="true"
      sx={{
        display: "flex",
        gap: "2px",
        height,
        bgcolor: board.total ? "transparent" : "action.selected",
        borderRadius: 999,
        overflow: "hidden",
      }}
    >
      {(progress ? stages.reverse() : stages).map((stage) => (
        <Box key={stage.value} sx={{ flexGrow: board[stage.value], bgcolor: colorOf(stage), borderRadius: "1px" }} />
      ))}
    </Box>
  );
};

export default StageBar;
