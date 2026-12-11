import { Box, Button, Skeleton, Typography } from "@mui/material";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import OverviewCard from "./OverviewCard";
import { getBoard } from "../../../api/projectsApi";
import { useAsync } from "../../../hooks/useAsync";
import { boardSummary, share } from "../../../utils/myWork";
import StageBar from "../../tasks/StageBar";
import { TASK_STAGES } from "../../../constants/tasks";
import { LOADING_DELAY_SX } from "../../../theme/motion";

const bodySx = { px: { xs: 2, sm: 2.5 }, py: 1.75 };

// one stage of the legend: its color (the bar's), name, count and share
const StageRow = ({ stage, count, percent }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}>
    <Box aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: stage.bar, flexShrink: 0 }} />
    <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0 }} noWrap>
      {stage.label}
    </Typography>
    <Typography variant="subtitle1" component="span">
      {count}
    </Typography>
    <Typography variant="body2" color="text.secondary" component="span" sx={{ width: 40, textAlign: "right" }}>
      {percent}%
    </Typography>
  </Box>
);

// The Overview's "Progress" card, in the side column under Project health: the project's task total, one stacked bar and a
// legend with to do / in progress / done by the board columns' categories. From the board's per-column counts, which
// are project-wide (the Scrum backlog too) and top-level tasks only. `taskVersion` changes after a task is created
// from Quick actions or restored, so the numbers load again.
const ProjectStats = ({ project, taskVersion }) => {
  const state = useAsync((signal) => getBoard(project.id, signal), [project.id, taskVersion], {
    fallback: "Couldn't load the task counts.",
  });

  const content = () => {
    // during a reload the previous numbers stay
    if (!state.data) {
      if (state.error) {
        return (
          <Box sx={{ ...bodySx, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {state.error}
            </Typography>
            <Button variant="outlined" size="small" onClick={state.reload}>
              Retry
            </Button>
          </Box>
        );
      }
      // the same shape with placeholders, so nothing under it moves when the numbers arrive
      return (
        <Box sx={{ ...bodySx, ...LOADING_DELAY_SX }}>
          <Typography variant="h5" component="p">
            <Skeleton width={110} />
          </Typography>
          <Skeleton variant="rounded" height={6} sx={{ my: 1.5 }} />
          {[0, 1, 2].map((i) => (
            <Typography key={i} variant="body2" sx={{ py: 0.5 }}>
              <Skeleton />
            </Typography>
          ))}
        </Box>
      );
    }

    const board = boardSummary(state.data.columns);
    return (
      <Box sx={bodySx}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap" }}>
          <Typography variant="h5" component="p">
            {board.total} {board.total === 1 ? "task" : "tasks"}
          </Typography>
          {board.subtasks > 0 && (
            <Typography variant="body2" color="text.secondary">
              plus {board.subtasks} {board.subtasks === 1 ? "subtask" : "subtasks"}
            </Typography>
          )}
        </Box>
        <Box sx={{ my: 1.5 }}>
          <StageBar board={board} />
        </Box>
        {board.total === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No tasks yet.
          </Typography>
        ) : (
          Object.values(TASK_STAGES).map((stage) => (
            <StageRow key={stage.value} stage={stage} count={board[stage.value]} percent={share(board[stage.value], board.total)} />
          ))
        )}
      </Box>
    );
  };

  return (
    <OverviewCard Icon={InsightsOutlinedIcon} title="Progress">
      {content()}
    </OverviewCard>
  );
};

export default ProjectStats;
