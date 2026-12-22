import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Paper } from "@mui/material";
import LoadState from "../../components/general/LoadState";
import PageLayout from "../../components/layouts/PageLayout";
import NoWorkAccess from "../../components/tasks/NoWorkAccess";
import ProjectStateBanner from "../../components/projects/ProjectStateBanner";
import TaskRiskProvider from "../../components/assistant/TaskRiskProvider";
import TaskView from "../../components/tasks/TaskView";
import SubtaskView from "../../components/tasks/subtasks/SubtaskView";
import { loadWork } from "../../components/tasks/loadWork";
import { getTask } from "../../api/tasksApi";
import { useAsync } from "../../hooks/useAsync";
import { useProjectAccess, useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { PERMISSIONS } from "../../constants/projects";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { can, isProjectReadOnly, projectPath } from "../../utils/project";
import { inEndedSprint } from "../../utils/sprint";
import { projectLabels } from "../../utils/task";
import { isWorkspaceArchived } from "../../utils/workspace";
import { LOADING_DELAY_SX } from "../../theme/motion";

// /workspaces/:workspaceSlug/projects/:projectId/tasks/:taskId
// The project and workspace come from the guards. It sits outside ProjectPage (no header or tabs), so it checks
// the work access and the archived state itself. Loads the task plus what the board loads (loadWork): the columns,
// the members to name the assignee, and the tasks for the project's labels. A subtask (`parentTaskId`) also loads
// its parent and gets its own, smaller view (SubtaskView). The task itself is TaskView, also used by the board's windows.
const TaskPage = () => {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const workspaceArchived = isWorkspaceArchived(workspace);
  const canEdit = !workspaceArchived && !isProjectReadOnly(project) && can(project, PERMISSIONS.EDIT_TASKS);

  const state = useAsync(
    async (signal) => {
      const [task, work] = await Promise.all([getTask(project.id, taskId, signal), loadWork(project, "board", signal)]);
      const parent = task.parentTaskId == null ? null : await getTask(project.id, task.parentTaskId, signal);
      // a task an ended sprint keeps is read-only (only comments, files and time): known from the sprints loadWork has
      const sprintEnded = project.template === "SCRUM" && inEndedSprint(task, work.sprints, parent);
      return { task, parent, columns: work.columns, members: work.members, labels: projectLabels(work.tasks), sprintEnded };
    },
    [project.id, taskId],
    { enabled: canView, fallback: "Couldn't load the task. Please try again.", messages: TASK_ERROR_MESSAGES },
  );

  // after a delete: back to the board / backlog it was opened from; a link opened directly ("default") has no page
  // before it
  const leave = () => {
    if (location.key !== "default") navigate(-1);
    else navigate(projectPath(workspace, project), { replace: true });
  };

  if (!canView) {
    return (
      <PageLayout>
        <NoWorkAccess />
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <TaskRiskProvider project={project}>
      <ProjectStateBanner workspace={workspace} project={project} />
      {state.data?.parent ? (
        <SubtaskView
          key={state.data.task.id}
          workspace={workspace}
          project={project}
          initialTask={state.data.task}
          parent={state.data.parent}
          columns={state.data.columns}
          members={state.data.members}
          canEdit={canEdit}
          sprintEnded={state.data.sprintEnded}
        />
      ) : state.data ? (
        <TaskView
          key={state.data.task.id}
          workspace={workspace}
          project={project}
          initialTask={state.data.task}
          columns={state.data.columns}
          members={state.data.members}
          labels={state.data.labels}
          canEdit={canEdit}
          sprintEnded={state.data.sprintEnded}
          onDeleted={leave}
        />
      ) : (
        <Paper elevation={0} sx={{ border: 1, borderColor: "divider", ...LOADING_DELAY_SX }}>
          <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={6} />
        </Paper>
      )}
      </TaskRiskProvider>
    </PageLayout>
  );
};

export default TaskPage;
