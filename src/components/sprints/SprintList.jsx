import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Link, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import RetroButton from "../retro/RetroButton";
import CapacityMeter from "../tasks/CapacityMeter";
import { Meter } from "../tasks/SprintProgress";
import SprintState from "../tasks/SprintState";
import StageBar from "../tasks/StageBar";
import { listEndedSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { formatDateRange } from "../../utils/format";
import { projectTabPath } from "../../utils/project";
import { goalAchievedLabel, goalAchievedTone, isSprintEnded, sprintPath, sprintResult } from "../../utils/sprint";
import { formatEstimate } from "../../utils/task";

const HISTORY_PAGE_SIZE = 20;

// The columns follow the list's own width, not the screen's (the sidebar takes its share): a narrow one keeps the sprint
// and its state (a tap opens the rest), then the work and the retro come in, then the dates and the goal's answer.
const ROOMY = "@container (min-width: 600px)";
const WIDE = "@container (min-width: 920px)";
const edge = { xs: 2, sm: 3 };
const stateCellSx = { width: 124 };
const datesCellSx = { display: "none", width: 216, [WIDE]: { display: "table-cell" } };
const workCellSx = { display: "none", width: 204, [ROOMY]: { display: "table-cell" } };
const goalCellSx = { display: "none", width: 104, [WIDE]: { display: "table-cell" } };
const actionCellSx = { display: "none", width: 144, textAlign: "right", pr: edge, [ROOMY]: { display: "table-cell" } };
const quietSx = { color: "text.secondary" };

// a goal takes two lines in a narrow list, one from there on
const goalSx = {
  ...quietSx,
  mt: 0.25,
  overflow: "hidden",
  overflowWrap: "anywhere",
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  [ROOMY]: { WebkitLineClamp: 1 },
};

const None = () => (
  <Typography variant="body2" sx={quietSx}>
    –
  </Typography>
);

// how much a sprint holds (planned: against its capacity, when it has one) or got done (ended: the frozen points, with
// what it carried over as the rest of the bar); "–" when it isn't known, e.g. imported from Jira
const SprintWork = ({ sprint }) => {
  if (!isSprintEnded(sprint)) {
    const points = Number(sprint.selectedPoints ?? 0);
    const count = sprint.taskIds.length;
    if (count === 0) {
      return (
        <Typography variant="body2" sx={quietSx}>
          No tasks yet
        </Typography>
      );
    }
    if (sprint.capacity != null) return <CapacityMeter total={points} capacity={sprint.capacity} fullWidth />;
    return (
      <Typography variant="body2" sx={{ ...quietSx, fontVariantNumeric: "tabular-nums" }}>
        <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
          {formatEstimate(points)}
        </Box>{" "}
        pts in {count} {count === 1 ? "task" : "tasks"}
      </Typography>
    );
  }

  const result = sprintResult(sprint);
  if (!result?.total) return <None />; // also when nothing in it had points
  return (
    <Meter value={formatEstimate(result.DONE)} rest={`of ${formatEstimate(result.total)} pts done`} fullWidth>
      <StageBar board={result} progress />
    </Meter>
  );
};

// one sprint: its name over its goal, state, dates, work, whether the goal was met, and what to open. The row opens an
// ended sprint's page (the goal, the answer and its note or the cancel reason in full), a planned one in the Backlog,
// where it is planned and started.
const SprintRow = ({ workspace, project, writable, sprint }) => {
  const navigate = useNavigate();
  const ended = isSprintEnded(sprint);
  const to = ended ? sprintPath(workspace, project, sprint.id) : projectTabPath(workspace, project, "backlog");
  const answer = goalAchievedLabel(sprint.goalAchieved);

  return (
    <TableRow hover onClick={() => navigate(to)} sx={{ cursor: "pointer", "& td": { py: 1.5 }, "&:last-child td": { borderBottom: 0 } }}>
      <TableCell sx={{ pl: edge }}>
        {/* a real link too, so the row works with the keyboard and "open in new tab" */}
        <Link
          component={RouterLink}
          to={to}
          color="text.primary"
          onClick={(e) => e.stopPropagation()}
          noWrap
          sx={{ display: "block", fontWeight: 600 }}
        >
          {sprint.name}
        </Link>
        {sprint.goal && (
          <Typography variant="body2" sx={goalSx}>
            {sprint.goal}
          </Typography>
        )}
      </TableCell>
      <TableCell sx={stateCellSx}>
        <SprintState status={sprint.status} />
      </TableCell>
      <TableCell sx={datesCellSx}>
        <Typography variant="body2" noWrap sx={{ ...quietSx, fontVariantNumeric: "tabular-nums" }}>
          {formatDateRange(sprint.startDate, sprint.endDate) || "No dates"}
        </Typography>
      </TableCell>
      <TableCell sx={workCellSx}>
        <SprintWork sprint={sprint} />
      </TableCell>
      <TableCell sx={goalCellSx}>
        {answer ? (
          <Typography variant="body2" sx={{ fontWeight: 500, color: goalAchievedTone(sprint.goalAchieved) }}>
            {answer}
          </Typography>
        ) : (
          // a cancel has no goal answer; a planned sprint can't have one yet
          ended && <None />
        )}
      </TableCell>
      <TableCell sx={actionCellSx} onClick={(e) => e.stopPropagation()}>
        {/* the button's words end at the card's edge, not its hover pill */}
        <Box sx={{ mr: -1 }}>
          {ended ? (
            <RetroButton sprint={sprint} workspace={workspace} project={project} writable={writable} variant="text" />
          ) : (
            <Button component={RouterLink} to={to} size="small" aria-label={`Open backlog: ${sprint.name}`} sx={quietSx}>
              Open backlog
            </Button>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
};

// Every sprint but the running one in one table: the planned ones (`planned`, in their order), then the completed and
// cancelled ones, newest first, a page at a time (the planned ones stay on the first page). The history loads on its
// own, so a failure there never takes the active and planned sprints down with it.
const SprintList = ({ workspace, project, writable, planned }) => {
  const [page, setPage] = useState(0);
  const history = useAsync((signal) => listEndedSprints(project.id, { page, size: HISTORY_PAGE_SIZE }, signal), [project.id, page], {
    fallback: "Previous sprint history is temporarily unavailable.",
  });
  const ended = history.data?.content ?? [];
  const sprints = page === 0 ? [...planned, ...ended] : ended;
  const tailSx = { borderTop: sprints.length ? 1 : 0, borderColor: "divider" };

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: "divider", overflow: "hidden", containerType: "inline-size" }}>
      <Table size="small" sx={{ tableLayout: "fixed" }}>
        <TableHead>
          <TableRow sx={{ "& th": { borderBottomWidth: 1, py: 1.25, fontWeight: 400 } }}>
            <TableCell sx={{ pl: edge }}>
              <Typography variant="h6" component="h2" sx={{ color: "text.primary" }}>
                Next and previous sprints
              </Typography>
            </TableCell>
            <TableCell sx={stateCellSx}>Status</TableCell>
            <TableCell sx={datesCellSx}>Dates</TableCell>
            <TableCell sx={workCellSx}>Work</TableCell>
            <TableCell sx={goalCellSx}>Goal met</TableCell>
            <TableCell sx={actionCellSx}>
              <Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                Open
              </Box>
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {sprints.map((sprint) => (
            <SprintRow key={sprint.id} workspace={workspace} project={project} writable={writable} sprint={sprint} />
          ))}
        </TableBody>
      </Table>

      {history.error ? (
        <Box sx={{ ...tailSx, px: edge, py: 2 }}>
          <Alert
            severity="warning"
            action={
              <Button color="inherit" size="small" onClick={history.reload}>
                Try again
              </Button>
            }
          >
            {history.error}
          </Alert>
        </Box>
      ) : !history.data ? (
        <Box sx={tailSx}>
          <LoadState loading rows={3} avatar={false} />
        </Box>
      ) : sprints.length === 0 ? (
        <Typography variant="body2" sx={{ ...quietSx, px: edge, py: 2 }}>
          No planned or previous sprints yet.
        </Typography>
      ) : (
        history.data.totalPages > 1 && (
          <Pager
            page={history.data.page}
            size={history.data.size}
            total={history.data.totalElements}
            totalPages={history.data.totalPages}
            shown={ended.length}
            noun="previous sprint"
            onPageChange={setPage}
          />
        )
      )}
    </Paper>
  );
};

export default SprintList;
