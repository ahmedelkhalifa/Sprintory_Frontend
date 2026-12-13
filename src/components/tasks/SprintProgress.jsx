import { Box, Tooltip, Typography } from "@mui/material";
import StageBar from "./StageBar";
import { TASK_STAGES } from "../../constants/tasks";
import { workByStage } from "../../utils/sprint";
import { formatEstimate } from "../../utils/task";

// a number over its bar ("18 of 24 pts planned"), the one shape for a sprint's progress and its capacity;
// `warn` turns the words amber, `fullWidth` fills the place it's in
export const Meter = ({ value, rest, warn = false, fullWidth = false, children }) => (
  <Box sx={{ width: fullWidth ? "100%" : 176 }}>
    <Typography
      variant="body2"
      sx={{ mb: 0.75, color: warn ? "warning.main" : "text.secondary", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}
    >
      <Box component="span" sx={{ color: warn ? "inherit" : "text.primary", fontWeight: 600 }}>
        {value}
      </Box>{" "}
      {rest}
    </Typography>
    {children}
  </Box>
);

// How far the running sprint is, the same in the Backlog's heading and on the Board: its work per stage as one bar
// (the Overview's) and "11 of 38 pts done", in tasks while nothing is estimated; the tooltip has every stage's share.
// `tasks` come from describeTasks, so they have their `stage`.
const SprintProgress = ({ tasks, fullWidth = false }) => {
  const work = workByStage(tasks);
  if (work.total === 0) return null;
  const unit = work.byPoints ? "pts" : "tasks";
  const detail = Object.values(TASK_STAGES)
    .map((stage) => `${stage.label} ${formatEstimate(work[stage.value])}`)
    .join(" · ");

  return (
    <Tooltip title={`${detail} (${unit})`}>
      <Box>
        <Meter value={formatEstimate(work.DONE)} rest={`of ${formatEstimate(work.total)} ${unit} done`} fullWidth={fullWidth}>
          <StageBar board={work} progress />
        </Meter>
      </Box>
    </Tooltip>
  );
};

export default SprintProgress;
