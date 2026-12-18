import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, Link, Tooltip, Typography } from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ViewColumnOutlinedIcon from "@mui/icons-material/ViewColumnOutlined";
import ViewListOutlinedIcon from "@mui/icons-material/ViewListOutlined";
import HomeSection from "./HomeSection";
import HealthLabel from "../health/HealthLabel";
import ProjectAvatar from "../projects/ProjectAvatar";
import StageBar from "../tasks/StageBar";
import { Meter } from "../tasks/SprintProgress";
import { projectPath, projectTabPath, projectsPath } from "../../utils/project";
import { projectProgress, projectsByWork, sprintDays, sprintDaysText } from "../../utils/myWork";
import { formatEstimate } from "../../utils/task";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { useProjectsHealth } from "../../hooks/useProjectsHealth";
import { LIST_SX, ROW_LINK_SX, ROW_SX } from "./homeLayout";

// the list comes before the caller's tasks, so it stays short; the full one is the Projects page
const MAX_ROWS = 3;

// the health label and the shortcuts stay above the row's own link
const ON_TOP_SX = { display: "flex", position: "relative", zIndex: 1 };

const WIDE = "@container (min-width: 560px)";
const rowSx = {
  ...ROW_SX,
  display: "grid",
  alignItems: "center",
  columnGap: 3,
  rowGap: 1.25,
  py: 1.5,
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gridTemplateAreas: "'about shortcuts' 'progress progress'",
  [WIDE]: {
    gridTemplateColumns: "minmax(0, 1fr) 176px 60px",
    gridTemplateAreas: "'about progress shortcuts'",
  },
};

// what the project's method watches: Scrum the running sprint, Kanban the WIP limits
const statusLine = ({ board, sprint, sprintOverdue, sprintsEnabled, wipLimitsEnabled }) => {
  if (sprintsEnabled) {
    if (!sprint) return { text: "No active sprint" };
    const days = sprintDays(sprint);
    const warn = sprintOverdue || days?.overdue > 0;
    const time = warn && !days?.overdue ? "past the end date" : sprintDaysText(days);
    return { text: [sprint.name, time].filter(Boolean).join(" · "), warn };
  }
  if (board.overLimit.length > 0) {
    const names = board.overLimit.join(", ");
    return { text: `${names} ${board.overLimit.length === 1 ? "is" : "are"} over the WIP limit`, warn: true };
  }
  return { text: wipLimitsEnabled ? "Within WIP limits" : "Kanban project" };
};

const Shortcut = ({ label, Icon, to }) => (
  <Tooltip title={label}>
    <IconButton component={RouterLink} to={to} size="small" aria-label={label} sx={{ width: 28, height: 28, color: "text.secondary" }}>
      <Icon fontSize="small" />
    </IconButton>
  </Tooltip>
);

// `health` is the project's health answer (PMP-184), or undefined for no label
const ProjectRow = ({ summary, workspace, health }) => {
  const { project, backlogEnabled } = summary;
  const status = statusLine(summary);
  const progress = projectProgress(summary);

  return (
    <Box component="li" sx={rowSx}>
      <Box sx={{ gridArea: "about", minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          <ProjectAvatar project={project} size={22} />
          <Link
            component={RouterLink}
            to={projectPath(workspace, project)}
            underline="none"
            variant="body1"
            noWrap
            sx={{ ...ROW_LINK_SX, fontWeight: 600 }}
          >
            {project.name}
          </Link>
          <Box sx={{ ...ON_TOP_SX, flexShrink: 0 }}>
            <HealthLabel health={health} quiet />
          </Box>
        </Box>
        <Typography variant="body2" noWrap sx={{ mt: 0.25, color: status.warn ? "warning.main" : "text.secondary" }}>
          {status.text}
        </Typography>
      </Box>

      <Box sx={{ gridArea: "progress", minWidth: 0 }}>
        {progress ? (
          <Meter
            value={formatEstimate(progress.done)}
            rest={`of ${formatEstimate(progress.total)} ${progress.unit} done`}
            fullWidth
          >
            <StageBar board={progress.bar} progress />
          </Meter>
        ) : (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No tasks yet
          </Typography>
        )}
      </Box>

      <Box sx={{ ...ON_TOP_SX, gridArea: "shortcuts", gap: 0.5, mr: -0.5, justifyContent: "flex-end" }}>
        {backlogEnabled && (
          <Shortcut label={`Backlog of ${project.name}`} Icon={ViewListOutlinedIcon} to={projectTabPath(workspace, project, "backlog")} />
        )}
        <Shortcut label={`Board of ${project.name}`} Icon={ViewColumnOutlinedIcon} to={projectTabPath(workspace, project, "board")} />
      </Box>
    </Box>
  );
};

// none to show: the workspace has no projects yet, or none that is active and has the caller in it
const emptyText = (workspaceTotal) =>
  workspaceTotal > 0
    ? "You're not in any of this workspace's active projects. View all projects to see them."
    : "No projects yet. A project holds its board, backlog, sprints, charter and chat.";

// the active projects the caller works in (from useMyWork), one row each: its health, its running sprint and how far it is.
// At most MAX_ROWS of them, the ones with the caller's nearest work (`items`) first, and "3 of 6" when there are more.
// workspaceTotal: how many projects the workspace has, for the empty text
const ProjectRows = ({ projects, items = [], workspaceTotal, sx }) => {
  const { workspace } = useWorkspaceAccess();
  const shown = projects ? projectsByWork(projects, items).slice(0, MAX_ROWS) : [];
  // the health labels, in one request once the rows are there (PMP-184)
  const health = useProjectsHealth(workspace.id, shown.map((summary) => summary.project.id));
  // a failed load already shows its error and retry in Assigned to me, from the same request
  if (!projects) return null;

  return (
    <HomeSection
      id="your-projects"
      title="Your projects"
      sx={sx}
      action={
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          {projects.length > shown.length && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {shown.length} of {projects.length}
            </Typography>
          )}
          <Link component={RouterLink} to={projectsPath(workspace)} variant="body2" sx={{ display: "inline-flex", alignItems: "center", fontWeight: 500, mr: -0.75 }}>
            View all projects <ChevronRightIcon fontSize="small" />
          </Link>
        </Box>
      }
    >
      {shown.length === 0 ? (
        <Typography variant="body1" sx={{ py: 2, color: "text.secondary" }}>
          {emptyText(workspaceTotal)}
        </Typography>
      ) : (
        <Box component="ul" sx={LIST_SX}>
          {shown.map((summary) => (
            <ProjectRow key={summary.project.id} summary={summary} workspace={workspace} health={health[summary.project.id]} />
          ))}
        </Box>
      )}
    </HomeSection>
  );
};

export default ProjectRows;
