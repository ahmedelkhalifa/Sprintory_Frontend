import { Box, MenuItem } from "@mui/material";
import StatusIcon from "./StatusIcon";
import { TASK_STAGES } from "../../constants/tasks";
import { statusFill, taskStage } from "../../utils/task";

// the status select's options: the board's columns, each with a circle that fills as the work moves right
export const columnOptions = (columns) =>
  columns.map((column) => (
    <MenuItem key={column.id} value={column.id}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <StatusIcon fill={statusFill(column.id, columns)} tone={TASK_STAGES[taskStage(column.id, columns)].tone} />
        {column.name}
      </Box>
    </MenuItem>
  ));
