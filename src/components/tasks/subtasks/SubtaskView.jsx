import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Divider, Link, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SubdirectoryArrowRightRoundedIcon from "@mui/icons-material/SubdirectoryArrowRightRounded";
import FormField from "../../forms/FormField";
import AssigneePicker from "../AssigneePicker";
import DetailRow from "../DetailRow";
import TaskActivity from "../TaskActivity";
import TaskAttachments from "../attachments/TaskAttachments";
import TaskBreadcrumbs from "../TaskBreadcrumbs";
import TaskDates from "../TaskDates";
import TaskDeleteAction from "../TaskDeleteAction";
import TaskDescription from "../TaskDescription";
import TaskStatusSelect from "../TaskStatusSelect";
import TaskTitleField from "../TaskTitleField";
import { updateSubtask } from "../../../api/tasksApi";
import { useFieldSave } from "../../../hooks/useFieldSave";
import { findAssignee, formatMinutes, subtaskChanges, subtaskValues, taskPath } from "../../../utils/task";
import { validateSubtask } from "../../../utils/validation";
import { revealChildren } from "../../../theme/motion";
import TaskMilestoneField from "../../milestones/TaskMilestoneField";
import TaskTimeSection from "../../timelog/TaskTimeSection";

// A subtask, opened from its parent's list (like a Jira child issue): only what a subtask has, i.e. its title,
// description, status, assignee and time estimate in minutes, saved with the subtask endpoint (the task PATCH would
// read `estimate` as story points), and its own attachments, comments and history. No type, priority, labels or
// subtasks (one level only). `parent` is its parent task, for the way back; deleting the subtask goes there too.
// The same layouts as TaskView: "page" (its own page), "sidebar" and "center" (the board's windows; the center one
// is a form with Save and Cancel, see TaskView). In a window `onOpenTask(parent.id)` goes back to the parent there.
const SubtaskView = ({
  workspace,
  project,
  initialTask,
  parent,
  columns,
  members,
  canEdit,
  layout = "page",
  onChanged,
  onOpenTask,
  onClose,
  onDirtyChange,
}) => {
  const navigate = useNavigate();
  const deferred = layout === "center";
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
    deferred,
    onSaved: (result) => {
      setTask(result);
      onChanged?.(result);
    },
  });
  const shown = deferred ? { ...task, ...fields.draft } : task;
  const locked = !canEdit || fields.submitting;
  const parentPath = taskPath(workspace, project, parent.id);
  const { errors } = fields;

  const save = async (patch) => {
    const saved = await fields.save(patch);
    if (deferred && saved.ok) onDirtyChange?.(true);
    return saved;
  };

  const finish = () => {
    onDirtyChange?.(false);
    onClose?.();
  };

  const saveAll = async () => {
    const { ok } = await fields.commit();
    if (ok) finish();
  };

  const cancel = () => {
    fields.discard();
    finish();
  };

  // in a window the parent opens there again; on the page its page does
  const backToParent = () => (onOpenTask ? onOpenTask(parent.id) : navigate(parentPath, { replace: true }));

  const saveMinutes = async () => {
    if (minutes === null) return;
    const { ok, invalid } = await save({ estimateMinutes: minutes.trim() });
    // keep an invalid value to fix; after a refusal show the subtask's time again
    if (ok || !invalid) setMinutes(null);
  };

  const saveAssignee = (member) => {
    if (member && !people.some((person) => person.userId === member.userId)) setPeople((prev) => [...prev, member]);
    save({ assigneeId: member?.userId ?? null });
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
      title={shown.title}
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
        description={shown.description}
        projectId={project.id}
        canEdit={canEdit}
        saving={fields.submitting}
        error={errors.description}
        deferred={deferred}
        onEdit={() => fields.clearFieldError("description")}
        onSave={(value) => save({ description: value })}
      />
    </Box>
  );

  const attachments = (
    <TaskAttachments
      project={project}
      taskId={task.id}
      canEdit={canEdit}
      onChanged={() => setAttachmentChanges((count) => count + 1)}
    />
  );

  const activity = <TaskActivity project={project} task={task} members={people} historyVersion={attachmentChanges} />;

  const statusRow = (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
      <TaskStatusSelect
        value={shown.statusId}
        columns={columns}
        canEdit={canEdit}
        disabled={locked}
        onChange={(statusId) => save({ statusId })}
      />
      <Box sx={{ flexGrow: 1 }} />
      {canEdit && !deferred && (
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

  const details = (
    <Accordion
      defaultExpanded
      disableGutters
      elevation={0}
      sx={{ border: 1, borderColor: "divider", borderRadius: 2, "&:before": { display: "none" } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>Details</Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0 }}>
        <DetailRow id="subtask-assignee" label="Assignee">
          <AssigneePicker
            id="subtask-assignee"
            label={null}
            projectId={project.id}
            value={findAssignee(shown.assigneeId, people)}
            onChange={saveAssignee}
            disabled={locked}
          />
        </DetailRow>
        <DetailRow id="subtask-time" label="Time (min)">
          <FormField
            id="subtask-time"
            type="number"
            value={minutes ?? String(shown.estimateMinutes ?? "")}
            disabled={locked}
            placeholder={canEdit ? "e.g. 90" : "None"}
            error={Boolean(errors.estimateMinutes)}
            helperText={errors.estimateMinutes || formatMinutes(minutes ?? shown.estimateMinutes)}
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
          <TaskMilestoneField id="subtask-milestone" project={project} task={task} writable={false} />
        </DetailRow>
      </AccordionDetails>
    </Accordion>
  );

  // its own time; the parent's total includes it
  const time = <TaskTimeSection task={task} onChanged={() => setAttachmentChanges((count) => count + 1)} />;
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
            {activity}
          </Box>
          <Box sx={column}>
            {statusRow}
            {details}
            {time}
            {dates}
          </Box>
        </Box>
        {canEdit && (
          <>
            <Divider />
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 1.5 }}>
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
              <Box sx={{ flexGrow: 1 }} />
              <Button onClick={cancel} color="inherit" disabled={fields.submitting}>
                Cancel
              </Button>
              <Button variant="contained" onClick={saveAll} loading={fields.submitting}>
                Save
              </Button>
            </Box>
          </>
        )}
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
