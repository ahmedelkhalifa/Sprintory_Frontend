import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageHeader from "../general/PageHeader";
import SectionCard from "../general/SectionCard";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import NoWorkAccess from "../tasks/NoWorkAccess";
import HandoverPanel from "./HandoverPanel";
import { getClosureSummaryById, listClosureSummaryIds } from "../../api/closureApi";
import { useAsync } from "../../hooks/useAsync";
import { OPEN_TASKS_LABEL, PERMISSIONS } from "../../constants/projects";
import { averageVelocityLabel, canUseHandover, closureTaskResult, closureTasksSorted } from "../../utils/closure";
import { formatDate } from "../../utils/format";
import { can, projectRoleLabel } from "../../utils/project";
import { taskPath } from "../../utils/task";
import { reveal } from "../../theme/motion";

// tasks shown before "Show more": a project can have thousands
const TASKS_SHOWN = 50;

// one labelled number or text of the summary's top card
const Fact = ({ label, children }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{children}</Typography>
  </Box>
);

const FACTS_GRID = {
  display: "grid",
  gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
  gap: 2.5,
  p: { xs: 2, sm: 3 },
};

const headCell = { fontWeight: 600, color: "text.secondary", whiteSpace: "nowrap" };

const TasksTable = ({ workspace, project, tasks }) => {
  const [all, setAll] = useState(false);
  const sorted = closureTasksSorted(tasks);
  const shown = all ? sorted : sorted.slice(0, TASKS_SHOWN);

  return (
    <>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={headCell}>Task</TableCell>
              <TableCell sx={headCell}>Status</TableCell>
              <TableCell sx={headCell}>Result</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((task) => (
              <TableRow key={task.id}>
                <TableCell sx={{ minWidth: 0 }}>
                  <Link component={RouterLink} to={taskPath(workspace, project, task.id)} underline="hover" color="text.primary">
                    <Box component="span" sx={{ fontWeight: 600, mr: 1 }}>
                      {task.key}
                    </Box>
                    {/* titles are plain text, never HTML */}
                    {task.title}
                  </Link>
                  {task.parentTaskId != null && (
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                      subtask
                    </Typography>
                  )}
                </TableCell>
                <TableCell>{task.status}</TableCell>
                <TableCell>
                  <ToneChip
                    tag
                    label={closureTaskResult(task)}
                    tone={task.delivered ? "success.main" : "text.secondary"}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {sorted.length > TASKS_SHOWN && (
        <Box sx={{ px: { xs: 2, sm: 3 }, py: 1, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? "Show fewer" : `Show all ${sorted.length} tasks`}
          </Button>
        </Box>
      )}
    </>
  );
};

// the saved summary itself, as it was at completion
const SummaryView = ({ workspace, project, summary }) => (
  <Stack spacing={3} sx={reveal(0)}>
    <SectionCard title="Project">
      <Box sx={FACTS_GRID}>
        <Fact label="Start date">{formatDate(summary.startDate) || "—"}</Fact>
        <Fact label="End date">{formatDate(summary.endDate) || "—"}</Fact>
        <Fact label="Completed by">{summary.completedBy || "—"}</Fact>
        <Fact label="Open tasks">{OPEN_TASKS_LABEL[summary.openTasks] ?? summary.openTasks ?? "—"}</Fact>
        <Fact label="Delivered tasks">{summary.deliveredTasks}</Fact>
        <Fact label="Not delivered tasks">{summary.notDeliveredTasks}</Fact>
        <Fact label="Delivered subtasks">{summary.deliveredSubtasks}</Fact>
        <Fact label="Not delivered subtasks">{summary.notDeliveredSubtasks}</Fact>
        {summary.template === "SCRUM" && (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <Fact label="Average velocity">{averageVelocityLabel(summary)}</Fact>
          </Box>
        )}
      </Box>
    </SectionCard>

    <SectionCard title="Lessons learned">
      {summary.lessonsLearned ? (
        // plain text with its line breaks, never rendered as HTML
        <Typography sx={{ p: { xs: 2, sm: 3 }, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {summary.lessonsLearned}
        </Typography>
      ) : (
        <Typography color="text.secondary" sx={{ p: { xs: 2, sm: 3 } }}>
          The project manager didn't write any.
        </Typography>
      )}
    </SectionCard>

    <SectionCard title="Members" count={summary.members?.length ?? 0}>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={headCell}>Name</TableCell>
              <TableCell sx={headCell}>Roles</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(summary.members ?? []).map((member) => (
              <TableRow key={member.userId}>
                <TableCell>{member.name}</TableCell>
                <TableCell>{(member.roles ?? []).map((role) => projectRoleLabel(role, summary.template)).join(", ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </SectionCard>

    {summary.template === "SCRUM" && (
      <SectionCard title="Sprints" count={summary.sprints?.length ?? 0}>
        {(summary.sprints ?? []).length === 0 ? (
          <Typography color="text.secondary" sx={{ p: { xs: 2, sm: 3 } }}>
            There were no sprints.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={headCell}>Sprint</TableCell>
                  <TableCell sx={headCell}>Status</TableCell>
                  <TableCell sx={headCell}>Dates</TableCell>
                  <TableCell sx={headCell} align="right">
                    Committed
                  </TableCell>
                  <TableCell sx={headCell} align="right">
                    Completed
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.sprints.map((sprint) => (
                  <TableRow key={sprint.id}>
                    <TableCell>{sprint.name}</TableCell>
                    <TableCell>{sprint.status}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {[formatDate(sprint.startDate), formatDate(sprint.endDate)].filter(Boolean).join(" – ") || "—"}
                    </TableCell>
                    <TableCell align="right">{sprint.committedPoints ?? "—"}</TableCell>
                    <TableCell align="right">{sprint.completedPoints ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </SectionCard>
    )}

    <SectionCard title="Tasks" count={summary.tasks?.length ?? 0}>
      {(summary.tasks ?? []).length === 0 ? (
        <Typography color="text.secondary" sx={{ p: { xs: 2, sm: 3 } }}>
          The project had no tasks.
        </Typography>
      ) : (
        <TasksTable workspace={workspace} project={project} tasks={summary.tasks} />
      )}
    </SectionCard>
  </Stack>
);

// .../closure (PMP-186): the frozen closure summary of a completed project, with a picker when it was completed more than
// once, and the handover export. Needs VIEW_WORK; a project with no saved summary (archived while active, or completed
// before summaries existed) says so. Not a tab: the Overview stays selected (ProjectPage's OVERVIEW_PAGES).
const ClosureSummaryPage = ({ workspace, project, onBack }) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const ids = useAsync((signal) => listClosureSummaryIds(project.id, signal), [project.id, project.status], {
    enabled: canView,
    fallback: "Couldn't load the closure summary. Please try again.",
  });
  // null = the latest
  const [picked, setPicked] = useState(null);
  const list = ids.data ?? [];
  const selectedId = picked != null && list.includes(picked) ? picked : (list[0] ?? null);
  const summary = useAsync((signal) => getClosureSummaryById(project.id, selectedId, signal), [project.id, selectedId], {
    enabled: canView && selectedId != null,
    fallback: "Couldn't load the closure summary. Please try again.",
  });

  if (!canView) return <NoWorkAccess />;

  const empty = !ids.loading && !ids.error && list.length === 0;

  return (
    <Box>
      <PageHeader
        breadcrumb={
          <Button color="inherit" startIcon={<ArrowBackIcon />} onClick={onBack}>
            Back to overview
          </Button>
        }
        title="Closure summary"
        subtitle={`${project.name} · saved when the project was completed; it never changes.`}
      />

      {list.length > 1 && (
        <TextField
          select
          size="small"
          label="Completion"
          value={selectedId ?? ""}
          onChange={(e) => setPicked(Number(e.target.value))}
          sx={{ mb: 2, minWidth: 240 }}
        >
          {list.map((id, index) => (
            <MenuItem key={id} value={id}>
              {`Completion ${list.length - index}${index === 0 ? " (latest)" : ""}`}
            </MenuItem>
          ))}
        </TextField>
      )}

      <Stack spacing={3}>
        {canUseHandover(project) && !ids.loading && <HandoverPanel project={project} summaryId={list[0] ?? null} />}

        {empty ? (
          <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
            <Alert severity="info" sx={{ border: 0 }}>
              This project has no closure summary. One is saved when a project is completed; archiving an active project
              doesn't create one.
            </Alert>
          </Paper>
        ) : (
          <LoadState
            loading={ids.loading || summary.loading}
            error={ids.error || summary.error}
            onRetry={ids.error ? ids.reload : summary.reload}
            rows={6}
          >
            {summary.data && <SummaryView workspace={workspace} project={project} summary={summary.data.summary} />}
          </LoadState>
        )}
      </Stack>
    </Box>
  );
};

export default ClosureSummaryPage;
