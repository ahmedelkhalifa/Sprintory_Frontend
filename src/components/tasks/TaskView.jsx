import { useRef, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Autocomplete,
  Box,
  Button,
  Divider,
  TextField,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FormField from "../forms/FormField";
import AssigneePicker from "./AssigneePicker";
import DetailRow from "./DetailRow";
import MoveConfirmDialog from "./MoveConfirmDialog";
import TaskActivity from "./TaskActivity";
import TaskBreadcrumbs from "./TaskBreadcrumbs";
import TaskDateFields from "./TaskDateFields";
import TaskDates from "./TaskDates";
import TaskDeleteAction from "./TaskDeleteAction";
import TaskDescription from "./TaskDescription";
import TaskStatusSelect from "./TaskStatusSelect";
import TaskTitleField from "./TaskTitleField";
import TaskValueSelect from "./TaskValueSelect";
import TaskWatchToggle from "./TaskWatchToggle";
import SubtaskList from "./subtasks/SubtaskList";
import TaskDependencies from "./dependencies/TaskDependencies";
import TaskAttachments from "./attachments/TaskAttachments";
import TaskMilestoneField from "../milestones/TaskMilestoneField";
import TaskTimeSection from "../timelog/TaskTimeSection";
import { getTask, updateTask } from "../../api/tasksApi";
import { useFieldSave } from "../../hooks/useFieldSave";
import { useLatched } from "../../hooks/useLatched";
import { TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { isProjectCompleted } from "../../utils/project";
import { wipWarningText } from "../../utils/board";
import { findAssignee, formatEstimate, taskChanges, taskValues } from "../../utils/task";
import { validateTask } from "../../utils/validation";
import { confirmedMove, moveConfirmation } from "../../utils/dependency";
import { revealChildren } from "../../theme/motion";

// One task with all its parts, in three layouts:
// - "page": the task's own page (breadcrumbs, two columns). Every change is saved at once, like in Jira: one field at
//   a time (useFieldSave with validateTask and taskChanges: only what changed, clear flags for emptied fields).
// - "sidebar": the Board's / Backlog's side panel, one column, saving the same way.
// - "center": the Board's center window, two columns that scroll on their own, as a form: changes wait in a draft
//   (useFieldSave `deferred`) until Save; Cancel drops them. `onDirtyChange(bool)` tells the window when there is
//   something to lose, `onClose` closes it after Save or Cancel.
// Under the description come its attachments, subtasks, dependencies and the activity. `onChanged(saved?)` runs after
// any change the board shows (a field, the milestone, a dependency, a subtask), `onDeleted` after a delete;
// `onOpenTask(id)` (the windows) opens a subtask inside the window instead of going to its page.
// `canEdit` = EDIT_TASKS and neither the workspace nor the project archived.
const TaskView = ({
  workspace,
  project,
  initialTask,
  columns,
  members,
  labels,
  canEdit,
  layout = "page",
  onChanged,
  onDeleted,
  onOpenTask,
  onClose,
  onDirtyChange,
}) => {
  const deferred = layout === "center";
  const [task, setTask] = useState(initialTask);
  const [estimate, setEstimate] = useState(null); // the typed estimate, until it's saved
  const [people, setPeople] = useState(members); // to name the assignee, plus anyone picked beyond the first page
  // a status change the backend wants confirmed (a blocked task going forward, or a parent with open subtasks going
  // into Done): { changes, confirmation }, waiting for a yes
  const [confirmDone, setConfirmDone] = useState(null);
  const shownConfirmDone = useLatched(confirmDone);
  const [wipNotice, setWipNotice] = useState(null); // a status change put the task over a column's WIP limit
  // the history has a new entry to show (an attachment or a dependency, which don't change the task itself)
  const [historyChanges, setHistoryChanges] = useState(0);
  // only the latest subtask refresh may land (see refreshTask)
  const refreshCount = useRef(0);

  const fields = useFieldSave(task, {
    toValues: taskValues,
    validate: validateTask,
    toChanges: taskChanges,
    send: (changes) => updateTask(project.id, task.id, changes),
    deferred,
    onSaved: (result) => {
      setTask(result);
      // in a window the board shows the WIP warning itself
      if (layout === "page") setWipNotice(wipWarningText(result.wipWarning, columns));
      onChanged?.(result);
    },
  });
  // what the fields show: the task, plus the form's unsaved changes in the center window
  const shown = deferred ? { ...task, ...fields.draft } : task;
  // one save at a time: each change is computed from the task the last save returned
  const locked = !canEdit || fields.submitting;
  // a completed project keeps other task edits, but not the dates (backend schedule-docs §1)
  const datesEditable = canEdit && !isProjectCompleted(project);

  const askToConfirm = (saved) => {
    // allowed, but only once the user confirms (backend tasks-docs §10.3, dependencies-docs §5)
    const confirmation = moveConfirmation(saved.error);
    if (confirmation) {
      fields.clearError();
      setConfirmDone({ changes: saved.changes, confirmation });
    }
  };

  // `patch` = the edited field(s), see useFieldSave
  const saveFields = async (patch) => {
    const saved = await fields.save(patch);
    if (deferred && saved.ok) onDirtyChange?.(true);
    askToConfirm(saved);
    return saved;
  };

  const finish = () => {
    onDirtyChange?.(false);
    onClose?.();
  };

  // the center window's Save: the whole draft at once, then the window closes
  const saveAll = async () => {
    const saved = await fields.commit();
    if (saved.ok) finish();
    else askToConfirm(saved);
  };

  const cancel = () => {
    fields.discard();
    finish();
  };

  // the same changes again with the confirmed flag; if the other warning comes back too, ask for that one next
  const moveAnyway = async () => {
    const changes = confirmedMove(confirmDone.changes, confirmDone.confirmation);
    const { ok, error } = await fields.send(changes);
    const next = ok ? null : moveConfirmation(error);
    if (next && !changes[next.flag]) {
      fields.clearError();
      setConfirmDone({ changes, confirmation: next });
      return;
    }
    setConfirmDone(null);
    if (ok && deferred) finish();
  };

  // a subtask was added, changed or deleted: the parent's "3 / 5 done" comes from the backend, so ask again.
  // Only the counts are taken: a field saved meanwhile must not be overwritten by an older copy of the task,
  // and of several refreshes only the last one counts
  const refreshTask = () => {
    onChanged?.();
    const request = ++refreshCount.current;
    getTask(project.id, task.id)
      .then((fresh) => {
        if (request !== refreshCount.current) return;
        setTask((prev) => ({ ...prev, subtaskDone: fresh.subtaskDone, subtaskTotal: fresh.subtaskTotal }));
      })
      .catch(() => {}); // the counts stay as they were; the list itself already shows the change
  };

  const saveEstimate = async () => {
    if (estimate === null) return;
    const { ok, invalid } = await saveFields({ estimate: estimate.trim() });
    // keep an invalid value to fix; after a refusal show the task's estimate again
    if (ok || !invalid) setEstimate(null);
  };

  const saveAssignee = (member) => {
    if (member && !people.some((person) => person.userId === member.userId)) setPeople((prev) => [...prev, member]);
    saveFields({ assigneeId: member?.userId ?? null });
  };

  const { errors } = fields;
  const targetColumn = shownConfirmDone && columns.find((column) => column.id === shownConfirmDone.changes.statusId);

  const alerts = (
    <>
      {fields.error && (
        <Alert severity="error" onClose={fields.clearError} sx={{ mb: 2 }}>
          {fields.error}
        </Alert>
      )}
      {wipNotice && (
        <Alert severity="warning" onClose={() => setWipNotice(null)} sx={{ mb: 2 }}>
          {wipNotice}
        </Alert>
      )}
    </>
  );

  const title = (
    <TaskTitleField
      title={shown.title}
      variant={layout === "page" ? "h4" : "h5"}
      canEdit={canEdit}
      error={errors.title}
      onEdit={() => fields.clearFieldError("title")}
      onSave={(value) => saveFields({ title: value })}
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
        onSave={(value) => saveFields({ description: value })}
      />
    </Box>
  );

  const attachments = (
    <TaskAttachments
      project={project}
      taskId={task.id}
      canEdit={canEdit}
      onChanged={() => setHistoryChanges((count) => count + 1)}
    />
  );

  const subtasks = (
    <SubtaskList
      workspace={workspace}
      project={project}
      parent={task}
      columns={columns}
      members={people}
      canEdit={canEdit}
      onChanged={refreshTask}
      onOpenTask={onOpenTask}
    />
  );

  const dependencies = (
    <TaskDependencies
      workspace={workspace}
      project={project}
      task={task}
      onChanged={(list) => {
        // the derived state comes with the lists; the rest of the task didn't change
        setTask((prev) => ({ ...prev, blocked: list.blocked, openBlockers: list.openBlockers }));
        setHistoryChanges((count) => count + 1);
        onChanged?.();
      }}
    />
  );

  const activity = <TaskActivity project={project} task={task} members={people} historyVersion={historyChanges} />;

  const statusRow = (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
      <TaskStatusSelect
        value={shown.statusId}
        columns={columns}
        canEdit={canEdit}
        disabled={locked}
        onChange={(statusId) => saveFields({ statusId })}
      />
      <Box sx={{ flexGrow: 1 }} />
      {/* a personal setting, so also for viewers and archived projects */}
      <TaskWatchToggle projectId={project.id} taskId={task.id} />
      {/* the center window has Delete next to Save */}
      {canEdit && !deferred && <TaskDeleteAction projectId={project.id} task={task} onDeleted={onDeleted} />}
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
        <DetailRow id="task-assignee" label="Assignee">
          <AssigneePicker
            id="task-assignee"
            label={null}
            projectId={project.id}
            value={findAssignee(shown.assigneeId, people)}
            onChange={saveAssignee}
            disabled={locked}
          />
        </DetailRow>
        <DetailRow id="task-priority" label="Priority">
          <TaskValueSelect
            id="task-priority"
            values={TASK_PRIORITIES}
            value={shown.priority}
            disabled={locked}
            onChange={(e) => saveFields({ priority: e.target.value })}
          />
        </DetailRow>
        <DetailRow id="task-type" label="Type">
          <TaskValueSelect
            id="task-type"
            values={TASK_TYPES}
            value={shown.type}
            disabled={locked}
            onChange={(e) => saveFields({ type: e.target.value })}
          />
        </DetailRow>
        <DetailRow id="task-labels" label="Labels">
          <Autocomplete
            id="task-labels"
            multiple
            freeSolo
            options={labels}
            value={shown.labels ?? []}
            disabled={locked}
            onChange={(_, next) =>
              saveFields({ labels: [...new Set(next.map((label) => label.trim()).filter(Boolean))] })
            }
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                placeholder={shown.labels?.length ? "" : canEdit ? "Add labels" : "None"}
                error={Boolean(errors.labels)}
                helperText={errors.labels}
              />
            )}
          />
        </DetailRow>
        <DetailRow id="task-estimate" label="Story points">
          <FormField
            id="task-estimate"
            type="number"
            value={estimate ?? formatEstimate(shown.estimate)}
            disabled={locked}
            placeholder={canEdit ? "Add an estimate" : "None"}
            error={Boolean(errors.estimate)}
            helperText={errors.estimate}
            onChange={(e) => {
              setEstimate(e.target.value);
              fields.clearFieldError("estimate");
            }}
            onBlur={saveEstimate}
            onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
          />
        </DetailRow>
        <TaskDateFields
          task={shown}
          canEdit={datesEditable}
          disabled={fields.submitting}
          errors={errors}
          onEdit={fields.clearFieldError}
          onSave={(dates) => saveFields(dates)}
          readOnlyNote={canEdit && !datesEditable ? "Dates can't change in a completed project." : null}
        />
        {/* saved on its own, also in the center window's form */}
        <DetailRow id="task-milestone" label="Milestone">
          <TaskMilestoneField
            id="task-milestone"
            project={project}
            task={task}
            writable={canEdit} // !workspaceArchived && !projectArchived
            onUpdated={(updated) => {
              setTask(updated);
              setHistoryChanges((c) => c + 1);
              onChanged?.(updated);
            }}
          />
        </DetailRow>
      </AccordionDetails>
    </Accordion>
  );

  const time = <TaskTimeSection task={task} onChanged={() => setHistoryChanges((count) => count + 1)} />;
  const dates = <TaskDates task={task} />;

  const confirmWindow = shownConfirmDone && (
    <MoveConfirmDialog
      open={Boolean(confirmDone)}
      task={task}
      confirmation={shownConfirmDone.confirmation}
      columnName={targetColumn?.name}
      loading={fields.submitting}
      onConfirm={moveAnyway}
      onClose={() => setConfirmDone(null)}
    />
  );

  if (layout === "sidebar") {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 } }}>
        {alerts}
        {title}
        <Box sx={{ mt: 2 }}>{statusRow}</Box>
        {description}
        <Box sx={{ mt: 3 }}>{details}</Box>
        {time}
        {/* no attachments or activity in the side panel: those are on the full page and in the center window */}
        {subtasks}
        {dependencies}
        {dates}
        {confirmWindow}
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
            {title}
            {description}
            {attachments}
            {subtasks}
            {dependencies}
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
                onDeleted={onDeleted}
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
        {confirmWindow}
      </Box>
    );
  }

  return (
    <Box>
      <TaskBreadcrumbs workspace={workspace} project={project} task={task} />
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
        {/* left: the title, the description, the attachments, the subtasks and the activity */}
        <Box>
          {title}
          {description}
          {attachments}
          {subtasks}
          {dependencies}
          {activity}
        </Box>

        {/* right: the status, the details, the time tracking and the dates */}
        <Box>
          {statusRow}
          {details}
          {time}
          {dates}
        </Box>
      </Box>
      {confirmWindow}
    </Box>
  );
};

export default TaskView;
