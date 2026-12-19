import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import NoWorkAccess from "../tasks/NoWorkAccess";
import SprintRiskBanner from "../assistant/SprintRiskBanner";
import CurrentSprintPanel from "./CurrentSprintPanel";
import SprintList from "./SprintList";
import { loadWork } from "../tasks/loadWork";
import { useAsync } from "../../hooks/useAsync";
import { PERMISSIONS } from "../../constants/projects";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { can, projectTabPath } from "../../utils/project";
import { LOADING_DELAY_SX, revealChildren } from "../../theme/motion";

// in the active sprint's place while none runs
const NoActiveSprint = ({ backlogPath }) => (
  <Paper
    elevation={0}
    sx={{
      border: 1,
      borderColor: "divider",
      p: { xs: 2, sm: 3 },
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 2,
    }}
  >
    <Box>
      <Typography variant="h6" component="h2">
        No active sprint
      </Typography>
      <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
        Plan a sprint in the backlog and start it to follow it here.
      </Typography>
    </Box>
    <Button component={RouterLink} to={backlogPath} variant="outlined" size="small">
      Open backlog
    </Button>
  </Paper>
);

// The Scrum project's sprints, read-only: the active one in a card of its own (CurrentSprintPanel), then every other one
// in a single list, planned first (SprintList).
const SprintsTab = ({ workspace, project, writable }) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const state = useAsync((signal) => loadWork(project, "board", signal), [project.id], {
    enabled: canView,
    fallback: "Couldn't load the sprints. Please try again.",
    messages: TASK_ERROR_MESSAGES,
  });

  if (!canView) return <NoWorkAccess />;

  if (!state.data) {
    return (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", ...LOADING_DELAY_SX }}>
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={4} avatar={false} />
      </Paper>
    );
  }

  const { tasks, members, sprints, board } = state.data;
  const active = sprints.find((sprint) => sprint.status === "ACTIVE");
  const planned = sprints.filter((sprint) => sprint.status === "PLANNED");
  const inActive = active && new Set(active.taskIds);

  return (
    <Stack spacing={3} sx={revealChildren(0)}>
      {active && <SprintRiskBanner workspace={workspace} project={project} sprint={active} />}
      {active ? (
        <CurrentSprintPanel
          workspace={workspace}
          project={project}
          sprint={active}
          tasks={tasks.filter((task) => inActive.has(task.id))}
          allTasks={tasks}
          members={members}
          overdue={board.activeSprint?.overdue}
        />
      ) : (
        <NoActiveSprint backlogPath={projectTabPath(workspace, project, "backlog")} />
      )}
      <SprintList workspace={workspace} project={project} writable={writable} planned={planned} />
    </Stack>
  );
};

export default SprintsTab;
