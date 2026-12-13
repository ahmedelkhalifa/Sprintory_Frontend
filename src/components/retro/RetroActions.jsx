import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Tooltip, Typography } from "@mui/material";
import AssigneeFace from "../tasks/AssigneeFace";
import StatusIcon from "../tasks/StatusIcon";
import RetroHeading from "./RetroHeading";
import { TASK_STAGES } from "../../constants/tasks";
import { actionFill } from "../../utils/retro";
import { taskPath } from "../../utils/task";

// One action: its task as it is now. A deleted task has only its key left
const ActionRow = ({ task, workspace, project }) => {
  const stage = TASK_STAGES[task.statusCategory] ?? TASK_STAGES.TODO;

  return (
    <Box
      component="li"
      sx={{
        display: "flex",
        gap: 1.25,
        py: 1.25,
        borderTop: 1,
        borderColor: "divider",
        // the heading's own line sits above the first row
        "&:first-of-type": { borderTop: 0, pt: 0 },
      }}
    >
      {task.deleted ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          <s>{task.key}</s> Deleted task
        </Typography>
      ) : (
        <>
          {/* the tooltip's text is also the circle's name for screen readers */}
          <Tooltip title={task.statusName}>
            <Box role="img" sx={{ height: 20, display: "flex", alignItems: "center", flexShrink: 0 }}>
              <StatusIcon fill={actionFill(task.statusCategory)} tone={stage.tone} />
            </Box>
          </Tooltip>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Link
              component={RouterLink}
              to={taskPath(workspace, project, task.id)}
              variant="body2"
              underline="hover"
              color="text.primary"
              sx={{ overflowWrap: "anywhere" }}
            >
              {task.title}
            </Link>
            <Typography variant="caption" sx={{ display: "block", mt: 0.25, color: "text.secondary", overflowWrap: "anywhere" }}>
              {task.key} · {task.sprintName ?? "Backlog"}
            </Typography>
          </Box>
          <AssigneeFace assignee={task.assignee && { userId: task.assignee.id, firstName: task.assignee.name }} />
        </>
      )}
    </Box>
  );
};

// A list of a retro's actions, each with its task's live status: this retro's, or the unfinished ones of an earlier
// retro. `action` is a control at the right of the heading, `empty` shows when there are none.
const RetroActions = ({ title, actions, empty, action, workspace, project }) => (
  <Box component="section" aria-label={title} sx={{ minWidth: 0 }}>
    <RetroHeading title={title} count={actions.length} action={action} />
    {actions.length > 0 ? (
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {actions.map(({ id, task }) => (
          <ActionRow key={id} task={task} workspace={workspace} project={project} />
        ))}
      </Box>
    ) : (
      empty
    )}
  </Box>
);

export default RetroActions;
