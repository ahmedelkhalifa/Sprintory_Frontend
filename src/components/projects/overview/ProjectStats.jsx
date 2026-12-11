import { Box, Skeleton, Typography } from "@mui/material";
import { CARD_PX } from "./cardLayout";
import { CardAction } from "./OverviewSection";
import { getBoard } from "../../../api/projectsApi";
import { useAsync } from "../../../hooks/useAsync";
import { boardSummary, share } from "../../../utils/myWork";
import StageBar from "../../tasks/StageBar";
import { TASK_STAGES } from "../../../constants/tasks";
import { LOADING_DELAY_SX } from "../../../theme/motion";

const bodySx = { px: CARD_PX, pt: 1.5, pb: 2.5 };

// the counts line up as figures (equal-width digits)
const figuresSx = { fontVariantNumeric: "tabular-nums" };

// one stage in the one-line legend: its color (the bar's) and "7 in progress"
const StageItem = ({ stage, count }) => (
  <Box component="li" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
    <Box aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: stage.bar, flexShrink: 0 }} />
    <Typography variant="body2" component="span" sx={{ whiteSpace: "nowrap" }}>
      <Box component="span" sx={{ fontWeight: 600, ...figuresSx }}>
        {count}
      </Box>{" "}
      {stage.label.toLowerCase()}
    </Typography>
  </Box>
);

// The task progress inside the Overview's Status section (ProjectHealthCard), with no section of its own: the
// project's task total and share done, one stacked bar and a one-line legend (to do / in progress / done by the board
// columns' categories). From the board's per-column counts, which are project-wide (the Scrum backlog too) and
// top-level tasks only. `taskVersion` changes after a task is created from Quick actions or restored, so the numbers
// load again.
const ProjectStats = ({ project, taskVersion }) => {
  const state = useAsync((signal) => getBoard(project.id, signal), [project.id, taskVersion], {
    fallback: "Couldn't load the task counts.",
  });

  // during a reload the previous numbers stay
  if (!state.data) {
    if (state.error) {
      return (
        <Box sx={{ ...bodySx, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {state.error}
          </Typography>
          <CardAction onClick={state.reload}>Try again</CardAction>
        </Box>
      );
    }
    // the same shape with placeholders, so nothing under it moves when the numbers arrive
    return (
      <Box sx={{ ...bodySx, ...LOADING_DELAY_SX }}>
        <Typography variant="subtitle1" component="p">
          <Skeleton width={140} />
        </Typography>
        <Skeleton variant="rounded" height={6} sx={{ my: 1.25 }} />
        <Typography variant="body2">
          <Skeleton width="80%" />
        </Typography>
      </Box>
    );
  }

  const board = boardSummary(state.data.columns);
  return (
    <Box sx={bodySx}>
      <Box sx={{ display: "flex", alignItems: "baseline", columnGap: 1, flexWrap: "wrap" }}>
        <Typography variant="subtitle1" component="p" sx={figuresSx}>
          {board.total} {board.total === 1 ? "task" : "tasks"}
          {/* the share done is the fact people look for: in the text color, only the separator is muted */}
          {board.total > 0 && (
            <>
              <Box component="span" sx={{ color: "text.secondary", mx: 0.75 }}>
                ·
              </Box>
              {share(board.DONE, board.total)}% done
            </>
          )}
        </Typography>
        {board.subtasks > 0 && (
          <Typography variant="body2" color="text.secondary" sx={figuresSx}>
            plus {board.subtasks} {board.subtasks === 1 ? "subtask" : "subtasks"}
          </Typography>
        )}
      </Box>
      <Box sx={{ my: 1.25 }}>
        <StageBar board={board} />
      </Box>
      {board.total === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No tasks yet.
        </Typography>
      ) : (
        <Box component="ul" aria-label="Tasks by stage" sx={{ m: 0, p: 0, listStyle: "none", display: "flex", flexWrap: "wrap", columnGap: 2, rowGap: 0.5 }}>
          {Object.values(TASK_STAGES).map((stage) => (
            <StageItem key={stage.value} stage={stage} count={board[stage.value]} />
          ))}
        </Box>
      )}
    </Box>
  );
};

export default ProjectStats;
