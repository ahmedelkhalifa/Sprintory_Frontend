import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Divider, Link, Typography } from "@mui/material";
import SubdirectoryArrowRightRoundedIcon from "@mui/icons-material/SubdirectoryArrowRightRounded";
import FormField from "../../forms/FormField";
import DetailRow from "../DetailRow";
import AssigneeField from "../details/AssigneeField";
import DetailsCard from "../details/DetailsCard";
import DetailSubhead from "../details/DetailSubhead";
import TaskActivity from "../TaskActivity";
import TaskAttachments from "../attachments/TaskAttachments";
import TaskGitHubLinks from "../../integrations/TaskGitHubLinks";
import TaskBreadcrumbs from "../TaskBreadcrumbs";
import TaskDates from "../TaskDates";
import TaskDeleteAction from "../TaskDeleteAction";
import TaskDescription from "../TaskDescription";
import TaskStatusSelect from "../TaskStatusSelect";
import WontDoMark from "../WontDoMark";
import EndedSprintMark from "../EndedSprintMark";
import TaskTitleField from "../TaskTitleField";
import { updateSubtask } from "../../../api/tasksApi";
import { useFieldSave } from "../../../hooks/useFieldSave";
import { findAssignees, formatMinutes, subtaskChanges, subtaskValues, taskPath } from "../../../utils/task";
import { validateSubtask } from "../../../utils/validation";
import { revealChildren } from "../../../theme/motion";
import TaskMilestoneField from "../../milestones/TaskMilestoneField";
import TaskTimeSection from "../../timelog/TaskTimeSection";

// A subtask, opened from its parent's list (like a Jira child issue): only what a subtask has, i.e. its title,
// description, status, assignee and time estimate in minutes, saved with the subtask endpoint (the task PATCH would
// read `estimate` as story points), and its own attachments, comments and history. No type, priority, labels or
// subtasks (one level only). `parent` is its parent task, for the way back; deleting the subtask goes there too.
// The same layouts as TaskView: "page" (its own page), "sidebar" and "center" (the board's windows; the center one
// has OK and Delete at the bottom), each field saved at once. In a window `onOpenTask(parent.id)` goes back to the
// parent there.
const SubtaskView = ({
  workspace,
  project,
  initialTask,
  parent,
  columns,
  members,
  canEdit: canEditWork,
  sprintEnded = false,
  layout = "page",
  onChanged,
  onOpenTask,
  onClose,
}) => {
  // the parent's ended sprint locks the subtask too (files stay open)
  const canEdit = canEditWork && !sprintEnded;
  const navigate = useNavigate();
  const [task, setTask] = useState(initialTask);
  const [minutes, setMinutes] = useState(null); // the typed time, until it's saved
  const [people, setPeople] = useState(members);
  // the history has a new entry to show (an attachment or logged time, which don't change the subtask itself)
  const [attachmentChanges, setAttachmentChanges] = useState(0);
  const fields = useFieldSave(task, {
    toValues: subtaskValues,
    validate: validateSubtask,
    toChanges: subtaskChanges,
    send: (changes) => updateSubtask(project.id, parent.id, task.id, changes),
    onSaved: (result) => {
      setTask(result);
      onChanged?.(result);
    },
  });
  const locked = !canEdit || fields.submitting;
  const parentPath = taskPath(workspace, project, parent.id);
  const { errors } = fields;

  const { save } = fields;

  // in a window the parent opens there again; on the page its page does
  const backToParent = () => (onOpenTask ? onOpenTask(parent.id) : navigate(parentPath, { replace: true }));

  const saveMinutes = async () => {
    if (minutes === null) return;
    const { ok, invalid } = await save({ estimateMinutes: minutes.trim() });
    // keep an invalid value to fix; after a refusal show the subtask's time again
    if (ok || !invalid) setMinutes(null);
  };

  const saveAssignee = (members) => {
    setPeople((prev) => [...prev, ...members.filter((member) => !prev.some((person) => person.userId === member.userId))]);
    save({ assigneeIds: members.map((member) => member.userId) });
  };

  const alerts = fields.error && (
    <Alert severity="error" onClose={fields.clearError} sx={{ mb: 2 }}>
      {fields.error}
    </Alert>
  );

  const parentLink = (
    <Link
      {...(onOpenTask
        ? { component: "button", type: "button", onClick: () => onOpenTask(parent.id) }
        : { component: RouterLink, to: parentPath })}
      underline="hover"
      color="text.secondary"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mb: 1, fontSize: 14, maxWidth: "100%" }}
    >
      <SubdirectoryArrowRightRoundedIcon fontSize="small" sx={{ transform: "scaleY(-1)" }} />
      <Box component="span" sx={{ flexShrink: 0 }}>
        Subtask of {parent.key}
      </Box>
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        · {parent.title}
      </Box>
    </Link>
  );

  const title = (
    <TaskTitleField
      title={task.title}
      variant={layout === "page" ? "h4" : "h5"}
      canEdit={canEdit}
      error={errors.title}
      onEdit={() => fields.clearFieldError("title")}
      onSave={(value) => save({ title: value })}
    />
  );

  const description = (
    <Box sx={{ mt: layout === "page" ? 4 : 3 }}>
      <Typography sx={{ fontWeight: 600, mb: 1 }}>Description</Typography>
      <TaskDescription
        description={task.description}
        projectId={project.id}
        canEdit={canEdit}
        saving={fields.submitting}
        error={errors.description}
        onEdit={() => fields.clearFieldError("description")}
        onSave={(value) => save({ description: value })}
      />
    </Box>
  );

  const attachments = (
    <TaskAttachments
      project={project}
      taskId={task.id}
      canEdit={canEditWork}
      onChanged={() => setAttachmentChanges((count) => count + 1)}
    />
  );

  // subtasks can be linked too (PMP-58), but are never moved by a merge
  const github = <TaskGitHubLinks project={project} taskId={task.id} />;

  const activity = <TaskActivity project={project} task={task} members={people} historyVersion={attachmentChanges} />;

  const statusRow = (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
      <TaskStatusSelect
        value={task.statusId}
        columns={columns}
        canEdit={canEdit}
        disabled={locked}
        onChange={(statusId) => save({ statusId })}
      />
      <WontDoMark task={task} />
      <EndedSprintMark ended={sprintEnded} />
      <Box sx={{ flexGrow: 1 }} />
      {/* the center window has Delete in its footer */}
      {canEdit && layout !== "center" && (
        <TaskDeleteAction
          projectId={project.id}
          task={task}
          onDeleted={() => {
            onChanged?.();
            backToParent();
          }}
        />
      )}
    </Box>
  );

  // the same Details card as a task's: People, then what a subtask has (its time and its parent's milestone)
  const details = (
    <DetailsCard>
      <DetailSubhead>People</DetailSubhead>
      <DetailRow id="subtask-assignee" label="Assignees">
        <AssigneeField
          id="subtask-assignee"
          projectId={project.id}
          value={findAssignees(task, people)}
          people={people}
          disabled={locked}
          onChange={saveAssignee}
        />
      </DetailRow>
      <Divider sx={{ my: 1.5 }} />
      <DetailRow id="subtask-time" label="Time (min)">
        <FormField
          id="subtask-time"
          type="number"
          value={minutes ?? String(task.estimateMinutes ?? "")}
          disabled={locked}
          placeholder={canEdit ? "e.g. 90" : "None"}
          error={Boolean(errors.estimateMinutes)}
          helperText={errors.estimateMinutes || formatMinutes(minutes ?? task.estimateMinutes)}
          onChange={(e) => {
            setMinutes(e.target.value);
            fields.clearFieldError("estimateMinutes");
          }}
          onBlur={saveMinutes}
          onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
          slotProps={{ htmlInput: { min: 1, step: 1 } }}
        />
      </DetailRow>
      <DetailRow id="subtask-milestone" label="Milestone">
        <TaskMilestoneField id="subtask-milestone" project={project} task={task} writable={false} withFlag />
      </DetailRow>
    </DetailsCard>
  );

    // its own time; the parent's total includes it
    const time = <TaskTimeSection project={project} task={task} onChanged={() => setAttachmentChanges((count) => count + 1)} />;
  const dates = <TaskDates task={task} />;

  if (layout === "sidebar") {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 } }}>
        {alerts}
        {parentLink}
        {title}
        <Box sx={{ mt: 2 }}>{statusRow}</Box>
        {description}
        <Box sx={{ mt: 3 }}>{details}</Box>
        {time}
        {/* no attachments or activity in the side panel: those are on the full page and in the center window */}
        {github}
        {dates}
      </Box>
    );
  }

  if (layout === "center") {
    // pt: the title and the status button start a little below the header
    const column = { overflowY: { md: "auto" }, px: { xs: 2, sm: 3 }, pt: 2.5, pb: 3, minHeight: 0 };
    return (
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: { xs: "auto", md: "hidden" },
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 360px" },
          }}
        >
          <Box sx={column}>
            {alerts}
            {parentLink}
            {title}
            {description}
            {attachments}
            {github}
            {activity}
          </Box>
          <Box sx={column}>
            {statusRow}
            {details}
            {time}
            {dates}
          </Box>
        </Box>
        {/* every field is already saved: OK only closes */}
        <Divider />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 1.5 }}>
          {canEdit && (
            <TaskDeleteAction
              projectId={project.id}
              task={task}
              trigger="button"
              disabled={fields.submitting}
              onDeleted={() => {
                onChanged?.();
                backToParent();
              }}
            />
          )}
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" onClick={onClose}>
            OK
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <TaskBreadcrumbs workspace={workspace} project={project} parent={parent} task={task} sx={{ mb: 1.5 }} />
      {alerts}

      {/* the main column arrives, then the side one */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 380px" },
          gap: 4,
          alignItems: "start",
          ...revealChildren(0),
        }}
      >
        {/* left: where it belongs, the title, the description, the attachments and the activity */}
        <Box>
          {parentLink}
          {title}
          {description}
          {attachments}
          {github}
          {activity}
        </Box>

        {/* right: the status, the details and the dates */}
        <Box>
          {statusRow}
          {details}
          {time}
          {dates}
        </Box>
      </Box>
    </Box>
  );
};

export default SubtaskView;
