import { useCallback, useRef, useState } from "react";
import { Alert, Box, Button, Divider, Typography, useMediaQuery } from "@mui/material";
import FormField from "../forms/FormField";
import DetailRow from "./DetailRow";
import AssigneeField from "./details/AssigneeField";
import DetailsCard from "./details/DetailsCard";
import DetailSubhead from "./details/DetailSubhead";
import LabelField from "./details/LabelField";
import { quietFieldSx } from "./details/quietField";
import MoveConfirmDialog from "./MoveConfirmDialog";
import TaskActivity from "./TaskActivity";
import TaskBreadcrumbs from "./TaskBreadcrumbs";
import TaskDateFields from "./TaskDateFields";
import TaskDates from "./TaskDates";
import TaskDeleteAction from "./TaskDeleteAction";
import TaskDescription from "./TaskDescription";
import TaskStatusSelect from "./TaskStatusSelect";
import WontDoMark from "./WontDoMark";
import EndedSprintMark from "./EndedSprintMark";
import RiskMarker from "../assistant/RiskMarker";
import TaskTitleField from "./TaskTitleField";
import TaskValueSelect from "./TaskValueSelect";
import TaskWatchToggle from "./TaskWatchToggle";
import SubtaskList from "./subtasks/SubtaskList";
import TaskDependencies from "./dependencies/TaskDependencies";
import TaskAllocations from "../allocations/TaskAllocations";
import TaskGitHubLinks from "../integrations/TaskGitHubLinks";
import { canSeeAllocations } from "../../utils/allocation";
import TaskAttachments from "./attachments/TaskAttachments";
import TaskMilestoneField from "../milestones/TaskMilestoneField";
import TaskTimeSection from "../timelog/TaskTimeSection";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import { getTask, updateTask } from "../../api/tasksApi";
import { useFieldSave } from "../../hooks/useFieldSave";
import { useLatched } from "../../hooks/useLatched";
import { TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { wipWarningText } from "../../utils/board";
import { findAssignees, formatEstimate, taskChanges, taskValues } from "../../utils/task";
import { validateTask } from "../../utils/validation";
import { confirmedSave, saveConfirmation } from "../../utils/dependency";
import { revealChildren } from "../../theme/motion";

// One task with all its parts, in three layouts:
// - "page": the task's own page (breadcrumbs, two columns; on phones one column in the center window's phone order).
// - "sidebar": the Board's / Backlog's side panel, one column.
// - "center": the Board's center window, two columns that scroll on their own, with OK (`onClose`) and Delete at the
//   bottom. Below `md` (phones) it's one column: the status under the title, then the description and Details, like
//   Jira's mobile view, so they aren't below a long activity.
// In every layout each change is saved at once, like in Jira: one field at a time (useFieldSave with validateTask and
// taskChanges: only what changed, clear flags for emptied fields); the description has its own Save / Cancel.
// Under the description come its attachments, subtasks, dependencies and the activity. `onChanged(saved?)` runs after
// any change the board shows (a field, the milestone, a dependency, a subtask), `onDeleted` after a delete;
// `onOpenTask(id)` (the windows) opens a subtask inside the window instead of going to its page.
// `canEdit` = EDIT_TASKS and neither the workspace nor the project archived. `sprintEnded`: an ended sprint keeps the
// task, so its fields, subtasks and Delete are locked too; files and the milestone (its own endpoint) stay open.
const TaskView = ({
  workspace,
  project,
  initialTask,
  columns,
  members,
  labels,
  canEdit: canEditWork,
  sprintEnded = false,
  layout = "page",
  onChanged,
  onDeleted,
  onOpenTask,
  onClose,
}) => {
  // the phone layout of the center window and the page (one column, status first)
  const canEdit = canEditWork && !sprintEnded;
  const narrow = useMediaQuery((theme) => theme.breakpoints.down("md"));
  const [task, setTask] = useState(initialTask);
  const [estimate, setEstimate] = useState(null); // the typed estimate, until it's saved
  const [people, setPeople] = useState(members); // to name the assignee, plus anyone picked beyond the first page
  // a save the backend wants confirmed (a blocked task going forward, a parent with open subtasks going into Done, or
  // dates that make a schedule conflict): { changes, confirmation }, waiting for a yes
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
    onSaved: (result) => {
      // a change's answer has no risk (the backend leaves it null); the one before stays until the task is read again
      setTask((prev) => ({ ...result, riskLevel: prev.riskLevel }));
      refreshCounts();
      // in a window the board shows the WIP warning itself
      if (layout === "page") setWipNotice(wipWarningText(result.wipWarning, columns));
      onChanged?.(result);
    },
  });
  // one save at a time: each change is computed from the task the last save returned
  const locked = !canEdit || fields.submitting;
  // a completed or archived project is read-only as a whole, dates included: `canEdit` already knows
  const datesEditable = canEdit;

  const askToConfirm = (saved) => {
    // allowed, but only once the user confirms (backend tasks-docs §10.3, dependencies-docs §5, schedule-docs §5)
    const confirmation = saveConfirmation(saved.error);
    if (confirmation) {
      fields.clearError();
      setConfirmDone({ changes: saved.changes, confirmation });
    }
  };

  // `patch` = the edited field(s), see useFieldSave
  const saveFields = async (patch) => {
    const saved = await fields.save(patch);
    askToConfirm(saved);
    return saved;
  };

  // the same changes again with the confirmed flag; if the other warning comes back too, ask for that one next
  const saveAnyway = async () => {
    const changes = confirmedSave(confirmDone.changes, confirmDone.confirmation);
    const { ok, error } = await fields.send(changes);
    const next = ok ? null : saveConfirmation(error);
    if (next && !changes[next.flag]) {
      fields.clearError();
      setConfirmDone({ changes, confirmation: next });
      return;
    }
    setConfirmDone(null);
  };

  // the parent's "3 / 5 done" comes from the backend, so ask again. Only the counts are taken: a field saved
  // meanwhile must not be overwritten by an older copy of the task, and of several refreshes only the last one counts
  const refreshCounts = useCallback(() => {
    const request = ++refreshCount.current;
    getTask(project.id, task.id)
      .then((fresh) => {
        if (request !== refreshCount.current) return;
        // the delay risk (PMP-198) moves with dates, blockers, subtasks and the assignee, and only a read has it
        setTask((prev) => ({
          ...prev,
          subtaskDone: fresh.subtaskDone,
          subtaskTotal: fresh.subtaskTotal,
          riskLevel: fresh.riskLevel ?? null,
        }));
      })
      .catch(() => {}); // the counts stay as they were; the list itself already shows the change
  }, [project.id, task.id]);
  // a merged pull request moves linked subtasks to Done in the background (integrations-docs §4.5), so the counts
  // load again when the window regains focus, like the subtask list and the GitHub links
  useReloadOnFocus(refreshCounts);

  // a subtask was added, changed or deleted
  const refreshTask = () => {
    onChanged?.();
    refreshCounts();
  };

  const saveEstimate = async () => {
    if (estimate === null) return;
    const { ok, invalid } = await saveFields({ estimate: estimate.trim() });
    // keep an invalid value to fix; after a refusal show the task's estimate again
    if (ok || !invalid) setEstimate(null);
  };

  const saveAssignee = (members) => {
    setPeople((prev) => [...prev, ...members.filter((member) => !prev.some((person) => person.userId === member.userId))]);
    saveFields({ assigneeIds: members.map((member) => member.userId) });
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
      title={task.title}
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
        description={task.description}
        projectId={project.id}
        canEdit={canEdit}
        saving={fields.submitting}
        error={errors.description}
        onEdit={() => fields.clearFieldError("description")}
        onSave={(value) => saveFields({ description: value })}
      />
    </Box>
  );

  const attachments = (
    <TaskAttachments
      project={project}
      taskId={task.id}
      canEdit={canEditWork}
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
        refreshCounts();
        setHistoryChanges((count) => count + 1);
        onChanged?.();
      }}
    />
  );

  // who is planned on the task (PMP-52): TaskView is a top-level task, so never shown for a subtask; not for Viewers
  const allocations = canSeeAllocations(project) && (
    <TaskAllocations workspace={workspace} project={project} task={task} />
  );

  // branches, commits and pull requests that mention the task's key (PMP-58); hidden while there are none
  const github = <TaskGitHubLinks project={project} taskId={task.id} />;

  const activity = <TaskActivity project={project} task={task} members={people} historyVersion={historyChanges} />;

  const statusRow = (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
      <TaskStatusSelect
        value={task.statusId}
        columns={columns}
        canEdit={canEdit}
        disabled={locked}
        onChange={(statusId) => saveFields({ statusId })}
      />
      <WontDoMark task={task} />
      <EndedSprintMark ended={sprintEnded} />
      {/* a WARNING or CRITICAL delay risk (PMP-198) with its Why? */}
      <RiskMarker task={task} size={20} />
      <Box sx={{ flexGrow: 1 }} />
      {/* a personal setting, so also for viewers and archived projects */}
      <TaskWatchToggle projectId={project.id} taskId={task.id} />
      {/* the center window has Delete in its footer */}
      {canEdit && layout !== "center" && <TaskDeleteAction projectId={project.id} task={task} onDeleted={onDeleted} />}
    </Box>
  );

  // the Details card, like Jira's: People (the assignee), the planning fields, then Schedule (the two dates)
  const details = (
    <DetailsCard>
      <DetailSubhead>People</DetailSubhead>
      <DetailRow id="task-assignee" label="Assignees">
        <AssigneeField
          id="task-assignee"
          projectId={project.id}
          value={findAssignees(task, people)}
          people={people}
          disabled={locked}
          onChange={saveAssignee}
        />
      </DetailRow>
      <Divider sx={{ my: 1.5 }} />
      <DetailRow id="task-priority" label="Priority">
        <TaskValueSelect
          id="task-priority"
          values={TASK_PRIORITIES}
          value={task.priority}
          disabled={locked}
          onChange={(e) => saveFields({ priority: e.target.value })}
          sx={quietFieldSx}
        />
      </DetailRow>
      <DetailRow id="task-type" label="Type">
        <TaskValueSelect
          id="task-type"
          values={TASK_TYPES}
          value={task.type}
          disabled={locked}
          onChange={(e) => saveFields({ type: e.target.value })}
          sx={quietFieldSx}
        />
      </DetailRow>
      <DetailRow id="task-labels" label="Labels">
        <LabelField
          id="task-labels"
          value={task.labels ?? []}
          options={labels}
          // not `locked`: a save in flight mustn't close the field while labels are typed one after another
          disabled={!canEdit}
          busy={fields.submitting}
          error={errors.labels}
          onChange={(next) => saveFields({ labels: next })}
        />
      </DetailRow>
      <DetailRow id="task-estimate" label="Story points">
        <FormField
          id="task-estimate"
          type="number"
          value={estimate ?? formatEstimate(task.estimate)}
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
      {/* saved through its own endpoint */}
      <DetailRow id="task-milestone" label="Milestone">
        <TaskMilestoneField
          id="task-milestone"
          project={project}
          task={task}
          withFlag
          writable={canEditWork} // not read-only: workspace and project both open for changes
          onUpdated={(updated) => {
            setTask((prev) => ({ ...updated, riskLevel: prev.riskLevel }));
            setHistoryChanges((c) => c + 1);
            onChanged?.(updated);
          }}
        />
      </DetailRow>

      <DetailSubhead sx={{ mt: 2, mb: 0.75 }}>Schedule</DetailSubhead>
      <TaskDateFields
        task={task}
        canEdit={datesEditable}
        disabled={fields.submitting}
        errors={errors}
        onEdit={fields.clearFieldError}
        onSave={(dates) => saveFields(dates)}
        // while the conflict warning is open, the dates it asks about stay in the boxes
        pending={confirmDone?.confirmation.kind === "schedule" ? confirmDone.changes : null}
      />
    </DetailsCard>
  );

  const time = <TaskTimeSection project={project} task={task} onChanged={() => setHistoryChanges((count) => count + 1)} />;
  const dates = <TaskDates task={task} />;

  const confirmWindow = shownConfirmDone && (
    <MoveConfirmDialog
      open={Boolean(confirmDone)}
      task={task}
      confirmation={shownConfirmDone.confirmation}
      columnName={targetColumn?.name}
      loading={fields.submitting}
      onConfirm={saveAnyway}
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
        {allocations}
        {github}
        {dates}
        {confirmWindow}
      </Box>
    );
  }

  if (layout === "center") {
    // pt: the title and the status button start a little below the header
    const column = { overflowY: "auto", px: 3, pt: 2.5, pb: 3, minHeight: 0 };
    const body = narrow ? (
      // phones: one column that scrolls as a whole: the status under the title, then the description, then Details
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: { xs: 2, sm: 3 }, pt: 2.5, pb: 3 }}>
        {alerts}
        {title}
        <Box sx={{ mt: 2 }}>{statusRow}</Box>
        {description}
        <Box sx={{ mt: 3 }}>{details}</Box>
        {time}
        {attachments}
        {subtasks}
        {dependencies}
        {allocations}
        {github}
        {activity}
        {dates}
      </Box>
    ) : (
      // side by side, each column scrolling on its own
      <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden", display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px" }}>
        <Box sx={column}>
          {alerts}
          {title}
          {description}
          {attachments}
          {subtasks}
          {dependencies}
          {allocations}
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
    );
    return (
      <Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        {body}
        {/* every field is already saved: OK only closes */}
        <Divider />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 3, py: 1.5 }}>
          {canEdit && (
            <TaskDeleteAction
              projectId={project.id}
              task={task}
              trigger="button"
              disabled={fields.submitting}
              onDeleted={onDeleted}
            />
          )}
          <Box sx={{ flexGrow: 1 }} />
          <Button variant="contained" onClick={onClose}>
            OK
          </Button>
        </Box>
        {confirmWindow}
      </Box>
    );
  }

  // phones: one column in the center window's phone order (status, description, Details, then the rest)
  if (narrow) {
    return (
      <Box>
        <TaskBreadcrumbs workspace={workspace} project={project} task={task} />
        {alerts}
        <Box sx={revealChildren(0)}>
          <Box>
            {title}
            <Box sx={{ mt: 2 }}>{statusRow}</Box>
            {description}
            <Box sx={{ mt: 3 }}>{details}</Box>
            {time}
          </Box>
          <Box>
            {attachments}
            {subtasks}
            {dependencies}
            {allocations}
            {github}
            {activity}
            {dates}
          </Box>
        </Box>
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
          {allocations}
          {github}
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
