import { Box } from "@mui/material";
import StatusIcon from "../tasks/StatusIcon";
import { TASK_STAGES } from "../../constants/tasks";
import { statusFill } from "../../utils/task";

const STAGE_FILL = { TODO: 0, IN_PROGRESS: 0.5, DONE: 1 };
const ICON_SX = { display: "inline-flex", flexShrink: 0 };

// A schedule task's status as the Board's and Backlog's circle (StatusIcon), with the column's name for screen
// readers and on hover, so a status never rests on color alone. How full it is comes from the board's columns; until
// they are there (or if they fail to load) the schedule's own category decides
const StageIcon = ({ task, columns, size }) => {
  const known = columns?.some((column) => column.id === task.statusId);
  return (
    <Box component="span" role="img" aria-label={task.statusName} title={task.statusName} sx={ICON_SX}>
      <StatusIcon
        fill={known ? statusFill(task.statusId, columns) : (STAGE_FILL[task.statusCategory] ?? 0)}
        tone={TASK_STAGES[task.statusCategory]?.tone ?? "text.secondary"}
        size={size}
      />
    </Box>
  );
};

export default StageIcon;
