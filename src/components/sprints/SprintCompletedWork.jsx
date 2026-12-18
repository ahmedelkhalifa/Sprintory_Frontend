import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import SectionCard from "../general/SectionCard";
import LoadState from "../general/LoadState";
import ShowAllRow from "../general/ShowAllRow";
import AssigneeFace from "../tasks/AssigneeFace";
import { listTasks } from "../../api/tasksApi";
import { listProjectMembers } from "../../api/projectsApi";
import { useAsync } from "../../hooks/useAsync";
import { TASK_TYPES } from "../../constants/tasks";
import { memberLabel } from "../../utils/people";
import { findAssignees, formatEstimate, taskPath } from "../../utils/task";

const PAGE_SIZE = 100;
const MEMBERS_SIZE = 100;
const SHOWN_AT_FIRST = 10;

const edgeSx = { xs: 2, sm: 2.5 };
const typeCellSx = { width: 44, pl: edgeSx, pr: 0 };
const keyCellSx = { width: 110 };
const assigneeCellSx = { display: { xs: "none", md: "table-cell" }, width: 200 };
const pointsCellSx = { width: 80, textAlign: "right", pr: edgeSx, fontVariantNumeric: "tabular-nums" };

// every top-level task still linked to the sprint, page by page; after the end those are exactly its done items
const loadSprintTasks = async (projectId, sprintId, signal) => {
  const tasks = [];
  for (let page = 0; ; page += 1) {
    const result = await listTasks(projectId, { sprintId, page, size: PAGE_SIZE }, signal);
    tasks.push(...(result.content ?? []));
    if (page + 1 >= (result.totalPages ?? 0)) return tasks;
  }
};

// An ended sprint's done work (GET /projects/{id}/tasks?sprintId=: done items stay linked to the sprint, the
// unfinished ones moved on), in sprint order: type, key, title, assignee and points; a row opens the task's page.
// The first SHOWN_AT_FIRST rows show, the rest behind "Show all".
const SprintCompletedWork = ({ workspace, project, sprint }) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const state = useAsync((signal) => loadSprintTasks(project.id, sprint.id, signal), [project.id, sprint.id], {
    fallback: "Couldn't load the sprint's tasks. Please try again.",
  });
  // only for the assignees' names; without them a row shows "User 7"
  const people = useAsync((signal) => listProjectMembers(project.id, { size: MEMBERS_SIZE }, signal), [project.id]);
  const members = people.data?.content ?? [];

  // the sprint's own order (its taskIds), anything it doesn't list at the end
  const order = new Map((sprint.taskIds ?? []).map((id, index) => [id, index]));
  const tasks = [...(state.data ?? [])].sort(
    (a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity),
  );
  const shown = expanded ? tasks : tasks.slice(0, SHOWN_AT_FIRST);

  let content;
  if (!state.data) {
    content = <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={4} />;
  } else if (tasks.length === 0) {
    content = (
      <Typography variant="body2" color="text.secondary" sx={{ px: edgeSx, py: 2.5 }}>
        No work was finished in this sprint.
      </Typography>
    );
  } else {
    content = (
      <>
        <Table size="small" sx={{ tableLayout: "fixed" }}>
          <TableHead>
            <TableRow>
              <TableCell sx={typeCellSx}>
                <Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  Type
                </Box>
              </TableCell>
              <TableCell sx={keyCellSx}>Key</TableCell>
              <TableCell>Title</TableCell>
              <TableCell sx={assigneeCellSx}>Assignees</TableCell>
              <TableCell sx={pointsCellSx}>Points</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((task) => {
              const to = taskPath(workspace, project, task.id);
              const type = TASK_TYPES[task.type] ?? TASK_TYPES.TASK;
              const assignees = findAssignees(task, members);
              return (
                <TableRow
                  key={task.id}
                  hover
                  onClick={() => navigate(to)}
                  sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}
                >
                  <TableCell sx={typeCellSx}>
                    <type.Icon fontSize="small" titleAccess={type.label} sx={{ color: type.tone, display: "block" }} />
                  </TableCell>
                  <TableCell sx={keyCellSx}>
                    {/* a real link too, so the row works with the keyboard and "open in new tab" */}
                    <Link
                      component={RouterLink}
                      to={to}
                      color="text.secondary"
                      underline="hover"
                      onClick={(e) => e.stopPropagation()}
                      noWrap
                      sx={{ display: "block", fontWeight: 600 }}
                    >
                      {task.key}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" noWrap>
                      {task.title}
                    </Typography>
                  </TableCell>
                  <TableCell sx={assigneeCellSx}>
                    {assignees.length ? (
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                        <AssigneeFace assignees={assignees} />
                        <Typography variant="body2" noWrap>
                          {assignees.map(memberLabel).join(", ")}
                        </Typography>
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Unassigned
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell sx={{ ...pointsCellSx, color: task.estimate == null ? "text.secondary" : "text.primary" }}>
                    {task.estimate == null ? "–" : formatEstimate(task.estimate)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {tasks.length > SHOWN_AT_FIRST && (
          <ShowAllRow expanded={expanded} total={tasks.length} noun="tasks" onToggle={() => setExpanded((open) => !open)} />
        )}
      </>
    );
  }

  return (
    <SectionCard title="Completed work" count={state.data ? tasks.length : undefined}>
      {content}
    </SectionCard>
  );
};

export default SprintCompletedWork;
