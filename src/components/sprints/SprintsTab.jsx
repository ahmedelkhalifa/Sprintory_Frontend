import { useState } from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import SectionCard from "../general/SectionCard";
import NoWorkAccess from "../tasks/NoWorkAccess";
import CurrentSprintPanel from "./CurrentSprintPanel";
import ScopeChanges from "./ScopeChanges";
import PreviousSprintsTable from "./PreviousSprintsTable";
import { loadWork } from "../tasks/loadWork";
import { listEndedSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { PERMISSIONS } from "../../constants/projects";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { can } from "../../utils/project";
import { formatEstimate } from "../../utils/task";
import { LOADING_DELAY_SX, revealChildren } from "../../theme/motion";

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const edgeSx = { px: { xs: 2, sm: 2.5 } };
const HISTORY_PAGE_SIZE = 20;

const sprintDates = (sprint) =>
  sprint.startDate && sprint.endDate ? `${formatDate(sprint.startDate)} – ${formatDate(sprint.endDate)}` : "No dates yet";

// the planned sprints in short: name, dates and size, points against capacity (amber when over)
const UpNext = ({ planned, onOpenBacklog }) => (
  <SectionCard
    title="Up next"
    count={planned.length}
    toolbar={
      onOpenBacklog && (
        <Button size="small" onClick={onOpenBacklog} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>
          Open backlog
        </Button>
      )
    }
  >
    {planned.length === 0 ? (
      <Typography variant="body2" color="text.secondary" sx={{ ...edgeSx, py: 1.75 }}>
        No planned sprints.
      </Typography>
    ) : (
      planned.map((sprint) => (
        <Box
          key={sprint.id}
          sx={{ ...edgeSx, py: 1.5, display: "flex", alignItems: "center", gap: 2, "& + &": { borderTop: 1, borderColor: "divider" } }}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
              {sprint.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
              {sprintDates(sprint)} · {plural(sprint.taskIds.length, "task")}
            </Typography>
          </Box>
          <Typography
            variant="body2"
            sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums", color: sprint.overCapacity ? "warning.main" : "text.secondary" }}
          >
            {formatEstimate(sprint.selectedPoints)}
            {sprint.capacity != null && ` / ${formatEstimate(sprint.capacity)}`} pts
          </Typography>
        </Box>
      ))
    )}
  </SectionCard>
);

// completed and cancelled sprints, newest first, a page at a time (the history is paged since PMP-169). Loaded on
// its own, so a failure here never takes the active and planned sprints down with it
const PreviousSprints = ({ workspace, project, writable }) => {
  const [page, setPage] = useState(0);
  const history = useAsync((signal) => listEndedSprints(project.id, { page, size: HISTORY_PAGE_SIZE }, signal), [project.id, page], {
    fallback: "Previous sprint history is temporarily unavailable.",
  });
  const sprints = history.data?.content ?? [];

  return (
    <SectionCard title="Previous sprints" count={history.data?.totalElements}>
      {history.error ? (
        <Box sx={{ ...edgeSx, py: 2 }}>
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
        <LoadState loading rows={3} />
      ) : sprints.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ ...edgeSx, py: 1.75 }}>
          No completed or cancelled sprints yet.
        </Typography>
      ) : (
        <>
          <PreviousSprintsTable workspace={workspace} project={project} writable={writable} sprints={sprints} />
          <Pager
            page={history.data.page}
            size={history.data.size}
            total={history.data.totalElements}
            totalPages={history.data.totalPages}
            shown={sprints.length}
            noun="sprint"
            onPageChange={setPage}
          />
        </>
      )}
    </SectionCard>
  );
};

// The Scrum project's sprints, read-only. Wide screens: the active sprint on the left (goal, day-strip, progress,
// points), the scope-change feed and the planned sprints beside it; completed and cancelled ones in a table below,
// each opening its own page.
const SprintsTab = ({ workspace, project, writable, onOpenBacklog }) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const state = useAsync((signal) => loadWork(project, "board", signal), [project.id], {
    enabled: canView,
    fallback: "Couldn't load the sprints. Please try again.",
    messages: TASK_ERROR_MESSAGES,
  });

  if (!canView) return <NoWorkAccess />;

  if (!state.data) {
    return (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, ...LOADING_DELAY_SX }}>
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={4} />
      </Paper>
    );
  }

  const { tasks, columns, members, sprints, board } = state.data;
  const active = sprints.find((sprint) => sprint.status === "ACTIVE");
  const planned = sprints.filter((sprint) => sprint.status === "PLANNED");
  const inActive = active && new Set(active.taskIds);

  // the sprint and its side column, then the history (once, when they arrive)
  return (
    <Stack spacing={3} sx={revealChildren(0)}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(320px, 1fr)" },
          gap: 3,
          alignItems: "start",
        }}
      >
        {active ? (
          <CurrentSprintPanel
            workspace={workspace}
            project={project}
            sprint={active}
            tasks={tasks.filter((task) => inActive.has(task.id))}
            columns={columns}
            overdue={board.activeSprint?.overdue}
          />
        ) : (
          <SectionCard title="No active sprint">
            <Box sx={{ ...edgeSx, py: 2.5 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Plan a sprint in the backlog and start it to follow it here.
              </Typography>
              <Button variant="outlined" onClick={onOpenBacklog}>
                Open the backlog
              </Button>
            </Box>
          </SectionCard>
        )}

        <Stack spacing={3} sx={{ minWidth: 0 }}>
          {active && (
            <ScopeChanges workspace={workspace} project={project} sprintId={active.id} members={members} tasks={tasks} />
          )}
          <UpNext planned={planned} onOpenBacklog={onOpenBacklog} />
        </Stack>
      </Box>

      <PreviousSprints workspace={workspace} project={project} writable={writable} />
    </Stack>
  );
};

export default SprintsTab;
