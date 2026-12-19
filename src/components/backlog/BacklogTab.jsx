import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Alert, Box, Button, Paper, Snackbar, Stack } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LoadState from "../general/LoadState";
import ConfirmDialog from "../general/ConfirmDialog";
import TaskList from "./TaskList";
import TaskRow, { TaskRowContent } from "./TaskRow";
import SprintHeader, { ListHeader } from "./SprintHeader";
import SprintDialog from "./SprintDialog";
import StartSprintDialog from "./StartSprintDialog";
import QuickAddRow from "./QuickAddRow";
import { SuggestedOrderButton, SuggestedOrderNote } from "./SuggestedOrder";
import { useSuggestedPriorities } from "./useSuggestedPriorities";
import { containerSx } from "./rowLayout";
import WhyPanel from "../assistant/WhyPanel";
import TaskPanel from "../tasks/TaskPanel";
import NoWorkAccess from "../tasks/NoWorkAccess";
import TaskFilterBar from "../tasks/filters/TaskFilterBar";
import { collisionDetection, dropTarget, isBelow, dropAnimationFor, DND_MEASURING } from "../tasks/dnd";
import { loadWork } from "../tasks/loadWork";
import { rankInBacklog } from "../../api/tasksApi";
import { deleteSprint, moveToSprint } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useSubmit } from "../../hooks/useSubmit";
import { useLatched } from "../../hooks/useLatched";
import { useProjectWorkStream } from "../../hooks/useProjectWorkStream";
import { useTaskFilterMatches } from "../../hooks/useTaskFilterMatches";
import { PERMISSIONS } from "../../constants/projects";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { errorMessage } from "../../utils/apiError";
import { inSuggestedOrder, priorityInsight, suggestionFor } from "../../utils/priority";
import { can } from "../../utils/project";
import {
  backlogView,
  canMoveTask,
  findTask,
  formatEstimate,
  movePermission,
  moveInBacklog,
  projectLabels,
  sumEstimates,
} from "../../utils/task";
import { EMPTY_TASK_FILTERS, hasTaskFilters } from "../../utils/taskFilters";
import { LOADING_DELAY_SX, reveal, revealChildren } from "../../theme/motion";
import { listMilestones } from "../../api/milestonesApi";
import LogTimeDialog from "../timelog/LogTimeDialog";
import { formatMinutes } from "../../utils/format";

// "24 tasks · 61 pts" beside the Backlog heading (every task, filtered or not; no points: the count only)
const backlogMeta = (tasks) => {
  const points = sumEstimates(tasks);
  const count = `${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
  return points > 0 ? [count, `${formatEstimate(points)} pts`] : [count];
};

// why a drop was refused, by the permission it needed
const NOT_ALLOWED = {
  [PERMISSIONS.MANAGE_BACKLOG]: "Only the Product Owner can reorder the backlog.",
  [PERMISSIONS.MANAGE_SPRINTS]: "Only the Scrum Master can move work into or out of a sprint.",
};

// The Backlog tab of a Scrum project (R13, planning from R14): planned and active sprints on top, the product
// backlog below. Tasks are dragged by their handle or moved from their menu; who may move what follows the
// project's permissions (ordering the backlog: Product Owner, anything with a sprint: Scrum Master).
// `writable` is false in an archived project or workspace, which makes everything read-only.
// `taskVersion` goes up when a task is created outside the tab (the project header's Create task window).
// `filters` come from the filter bar (shared with the Board): the backend says which tasks match, the lists show
// only those (their counts and estimates still cover every task).
// The Assistant (PMP-197) adds a hint to the tasks whose priority should go up, and "Sort by suggested order": a view of
// the backlog only, so nothing is dragged or ranked while it's on.
const BacklogTab = ({ project, writable, taskVersion = 0, filters, onFiltersChange }) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  // a reload, not a dependency: the lists stay on screen while the new task loads in
  const backlogState = useAsync((signal) => loadWork(project, "backlog", signal), [project.id], {
    enabled: canView,
    fallback: "Couldn't load the backlog. Please try again.",
    messages: TASK_ERROR_MESSAGES,
  });
  const { reload: reloadBacklog } = backlogState;
  // no filter requests for someone who can't see the work
  const match = useTaskFilterMatches(project.id, "backlog", canView ? filters : EMPTY_TASK_FILTERS);
  const milestonesState = useAsync((signal) => listMilestones(project.id, signal), [project.id], {
    enabled: canView,
  });
  const { reload: reloadMatches } = match;
  const [bySuggestion, setBySuggestion] = useState(false);
  const priorities = useSuggestedPriorities(project, bySuggestion);
  const { reload: reloadPriorities } = priorities;
  const [why, setWhy] = useState(null); // the suggestion whose "Why?" is open
  const openWhy = useCallback((suggestion) => setWhy(priorityInsight(suggestion)), []);
  // only changes while the tab is open: the first load already has every task created before it
  const seenTaskVersion = useRef(taskVersion);
  useEffect(() => {
    if (taskVersion === seenTaskVersion.current) return;
    seenTaskVersion.current = taskVersion;
    reloadBacklog();
    reloadMatches(); // the new task may match the filters
    reloadPriorities();
  }, [taskVersion, reloadBacklog, reloadMatches, reloadPriorities]);
  // moves show at once and are sent in the background; the loaded data wins again after the next load
  const [optimistic, setOptimistic] = useState({ source: null, state: null });
  const [openTaskId, setOpenTaskId] = useState(null);
  // which window is open: create-sprint / edit-sprint / start-sprint / delete-sprint (+ sprint), log-time (+ task)
  const [dialog, setDialog] = useState(null);
  const shownDialog = useLatched(dialog);
  // the same function for every row, so the memoized rows aren't redrawn for it
  const openLogTime = useCallback((task) => setDialog({ type: "log-time", task }), []);
  // { text, severity }: "warning" for a move the user may not make, "error" for one the backend refused, "success"
  // for time logged from a row's menu
  const [notice, setNotice] = useState(null);
  // how the copy lands when it's dropped (set when a drag starts: keyboard drags don't animate)
  const [dropAnimation, setDropAnimation] = useState(null);
  const [pendingMoves, setPendingMoves] = useState(0);
  const [dragging, setDragging] = useState(null); // { taskId, fromSprintId, byKeyboard }
  const [overSprintId, setOverSprintId] = useState(undefined); // list under the pointer (null = backlog)
  const removeSprint = useSubmit(TASK_ERROR_MESSAGES);
  const sensors = useSensors(
    // a short move before dragging starts, so clicks on the row still work
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useProjectWorkStream({
    projectId: project.id,
    enabled: canView,
    paused: Boolean(dragging) || pendingMoves > 0 || backlogState.loading || match.loading,
    onChange: () => {
      reloadBacklog();
      reloadMatches();
      reloadPriorities();
      milestonesState.reload();
    },
  });

  const data = backlogState.data;
  // { tasks, sprints }: what moves change; `view` is the lists on screen
  const state = optimistic.source === data && optimistic.state ? optimistic.state : data;
  const view = useMemo(() => (state ? backlogView(state) : null), [state]);
  const canPlan = writable && can(project, PERMISSIONS.MANAGE_SPRINTS);
  const mayMove = useCallback(
    (fromSprintId, toSprintId) => writable && canMoveTask(project, fromSprintId, toSprintId),
    [writable, project],
  );

  // The rows' callbacks stay the same until the lists change, so the renders a drag causes (when it starts and when
  // it crosses into another list) skip every row (TaskRow is memoized) instead of redrawing them all.
  // move = { taskId, sprintId (null = backlog), afterTaskId (null = first) }
  const applyMove = useCallback(
    async (move) => {
      const from = findTask(view, move.taskId);
      if (!from) return;
      if (!mayMove(from.sprintId, move.sprintId)) {
        setNotice({ severity: "warning", text: NOT_ALLOWED[movePermission(from.sprintId, move.sprintId)] });
        return;
      }
      const before = state;
      setOptimistic({ source: data, state: moveInBacklog(state, move) });
      setPendingMoves((n) => n + 1);
      try {
        // ranking the backlog is a task endpoint; anything with a sprint goes to the sprint move endpoint
        if (from.sprintId === null && move.sprintId === null) await rankInBacklog(project.id, move.taskId, move.afterTaskId);
        else await moveToSprint(project.id, move);
      } catch (err) {
        setOptimistic({ source: data, state: before });
        setNotice({
          severity: "error",
          text: errorMessage(err, "Couldn't move the task. Please try again.", TASK_ERROR_MESSAGES),
        });
      } finally {
        setPendingMoves((n) => n - 1);
      }
    },
    [view, state, data, mayMove, project.id],
  );

  // the menu's moves for a row, limited to what this user may do (worked out when the menu opens)
  const movesFor = useCallback(
    (task, sprintId) => {
      const moves = [];
      // the top and bottom of the saved order aren't the ones on screen while it's sorted by suggestion
      if (sprintId === null && !bySuggestion && mayMove(null, null)) {
        const index = view.backlog.findIndex((t) => t.id === task.id);
        const last = view.backlog.at(-1);
        if (index > 0) moves.push({ label: "Move to top of backlog", sprintId: null, afterTaskId: null });
        if (index < view.backlog.length - 1) moves.push({ label: "Move to bottom of backlog", sprintId: null, afterTaskId: last.id });
      }
      if (canPlan) {
        view.sprints
          .filter((sprint) => sprint.id !== sprintId)
          .forEach((sprint) =>
            moves.push({ label: `Move to ${sprint.name}`, sprintId: sprint.id, afterTaskId: sprint.tasks.at(-1)?.id ?? null }),
          );
        // it goes back to its own place in the backlog
        if (sprintId !== null) moves.push({ label: "Move to backlog", sprintId: null, afterTaskId: null });
      }
      return moves.map((move) => ({ ...move, taskId: task.id }));
    },
    [view, mayMove, canPlan, bySuggestion],
  );

  if (!canView) return <NoWorkAccess />;

  if (!state) {
    return (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", ...LOADING_DELAY_SX }}>
        <LoadState loading={!backlogState.error} error={backlogState.error} onRetry={backlogState.reload} rows={6} />
      </Paper>
    );
  }

  const canEditTasks = writable && can(project, PERMISSIONS.EDIT_TASKS);
  const canRank = writable && can(project, PERMISSIONS.MANAGE_BACKLOG);
  // the row menu's Log time; the backend checks again (a completed project, which the response can't tell yet)
  const canLogTime = writable && can(project, PERMISSIONS.LOG_TIME);
  // a filtered list hides rows, so dropping "before" a row would be ambiguous: no dragging while filtering
  // (the row menu's moves still work)
  const filtering = hasTaskFilters(filters);
  // only the tasks the backend says match the filters (all of them when no filter is set)
  const keep = (tasks) => (match.matches ? tasks.filter((task) => match.matches.has(task.id)) : tasks);
  const activeSprint = view.sprints.find((sprint) => sprint.status === "ACTIVE");
  // a change can change what matches too
  const reload = () => {
    backlogState.reload();
    match.reload();
    reloadPriorities();
  };
  // the saved order until the suggested one has loaded, or when it couldn't
  const backlog = priorities.order.data ? inSuggestedOrder(view.backlog, priorities.order.data) : view.backlog;

  const listOf = (sprintId) =>
    sprintId === null ? view.backlog : view.sprints.find((sprint) => sprint.id === sprintId).tasks;

  // rows in a sprint move only with MANAGE_SPRINTS; backlog rows with either permission. Not in the suggested order
  // either: a drop would save a place that isn't the one on screen
  const canDragFrom = (sprintId) => !filtering && !bySuggestion && (sprintId === null ? canRank || canPlan : canPlan);

  const lookup = (taskId) => findTask(view, taskId);

  const handleDragStart = ({ active, activatorEvent }) => {
    const from = lookup(active.data.current.taskId);
    // a keyboard drag doesn't animate its pickup
    const byKeyboard = activatorEvent instanceof KeyboardEvent;
    setDropAnimation(dropAnimationFor(byKeyboard));
    setDragging(from && { taskId: from.task.id, fromSprintId: from.sprintId, byKeyboard });
  };

  const handleDragOver = ({ over }) => setOverSprintId(dropTarget(over, lookup)?.sprintId);

  const handleDragEnd = ({ active, over }) => {
    setDragging(null);
    setOverSprintId(undefined);
    const target = dropTarget(over, lookup);
    const from = lookup(active.data.current.taskId);
    if (!target || !from) return;

    const list = listOf(target.sprintId);
    let afterTaskId;
    if (target.sprintId === from.sprintId) {
      if (target.overTaskId === null) return; // dropped on its own list's empty space
      const newIndex = list.findIndex((t) => t.id === target.overTaskId);
      if (newIndex === from.index) return;
      const reordered = arrayMove(list, from.index, newIndex);
      afterTaskId = reordered[newIndex - 1]?.id ?? null;
    } else if (target.overTaskId !== null) {
      // into another list: before the row it was dropped on, or after it when dropped on its lower half
      const overIndex = list.findIndex((t) => t.id === target.overTaskId);
      afterTaskId = isBelow(active, over) ? target.overTaskId : (list[overIndex - 1]?.id ?? null);
    } else {
      afterTaskId = list.at(-1)?.id ?? null; // on the list itself: at its end
    }
    applyMove({ taskId: from.task.id, sprintId: target.sprintId, afterTaskId });
  };

  const handleDragCancel = () => {
    setDragging(null);
    setOverSprintId(undefined);
  };

  // highlight the list a dragged task would land in, when it's another list and the move is allowed
  const highlighted = (sprintId) =>
    Boolean(dragging) &&
    overSprintId === sprintId &&
    dragging.fromSprintId !== sprintId &&
    mayMove(dragging.fromSprintId, sprintId);

  const rows = (tasks, sprintId) =>
    keep(tasks).map((task) => (
      <TaskRow
        key={task.id}
        task={task}
        suggestion={suggestionFor(priorities.suggestions, task)}
        onWhy={openWhy}
        sprintId={sprintId}
        canDrag={canDragFrom(sprintId)}
        getMoves={movesFor}
        onMove={applyMove}
        onOpen={setOpenTaskId}
        onLogTime={canLogTime ? openLogTime : undefined}
      />
    ));

  const emptyText = (tasks, fallback) => (filtering && tasks.length > 0 ? "No tasks match these filters." : fallback);
  const draggedTask = dragging && lookup(dragging.taskId)?.task;
  const closeDialog = () => setDialog(null);
  const afterChange = () => {
    closeDialog();
    reload();
  };

  const handleDeleteSprint = async () => {
    const { ok } = await removeSprint.run(() => deleteSprint(dialog.sprint.id));
    if (ok) afterChange();
  };

  // the filters come in first, then each sprint box and the backlog, one after another (once, when it arrives)
  return (
    <Box>
      <Box sx={reveal(0)}>
        <TaskFilterBar
          multiAssignee
          filters={filters}
          onChange={onFiltersChange}
          members={data.members}
          columns={data.columns}
          labels={projectLabels(state.tasks)}
          match={match}
          milestones={milestonesState.data?.milestones ?? []}
          shown={keep(state.tasks).length}
          total={state.tasks.length}
          // Create task is the project header's (on every tab), so only the sprint button sits here
          actions={
            canPlan && (
              <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setDialog({ type: "create-sprint" })} sx={{ height: 40 }}>
                Create sprint
              </Button>
            )
          }
        />
      </Box>

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        measuring={DND_MEASURING}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <Stack spacing={2.5} sx={revealChildren(1)}>
          {view.sprints.map((sprint) => (
            <TaskList
              key={sprint.id}
              sprintId={sprint.id}
              tasks={keep(sprint.tasks)}
              highlight={highlighted(sprint.id)}
              emptyText={emptyText(sprint.tasks, canPlan ? "Drag tasks here to plan this sprint." : "No tasks planned yet.")}
              header={(fold) => (
                <SprintHeader
                  fold={fold}
                  sprint={sprint}
                  canPlan={canPlan}
                  startBlocked={Boolean(activeSprint)}
                  onStart={() => setDialog({ type: "start-sprint", sprint })}
                  onEdit={() => setDialog({ type: "edit-sprint", sprint })}
                  onDelete={() => setDialog({ type: "delete-sprint", sprint })}
                />
              )}
            >
              {rows(sprint.tasks, sprint.id)}
            </TaskList>
          ))}

          {/* before any sprint exists the sprint box still shows, as the place where planning happens */}
          {view.sprints.length === 0 && (
            <TaskList
              sprintId="placeholder"
              tasks={[]}
              droppable={false}
              emptyText={
                canPlan
                  ? "Create a sprint, then drag tasks here from the backlog to plan it."
                  : "No sprint is planned yet. The Scrum Master plans sprints here."
              }
              emptyAction={
                canPlan && (
                  <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setDialog({ type: "create-sprint" })}>
                    Create sprint
                  </Button>
                )
              }
              header={() => <ListHeader title="Sprint planning" meta={["No sprint yet"]} />}
            />
          )}

          <TaskList
            sprintId={null}
            tasks={keep(backlog)}
            highlight={highlighted(null)}
            emptyText={emptyText(
              view.backlog,
              canEditTasks ? "The backlog is empty. Add the first task in the row above." : "The backlog is empty.",
            )}
            header={(fold) => (
              <ListHeader
                fold={fold}
                title="Backlog"
                meta={backlogMeta(view.backlog)}
                actions={
                  priorities.available &&
                  view.backlog.length > 0 && <SuggestedOrderButton on={bySuggestion} onChange={setBySuggestion} />
                }
              />
            )}
            // above the rows, so adding never needs scrolling past a long backlog
            toolbar={
              <>
                {bySuggestion && <SuggestedOrderNote order={priorities.order} />}
                {canEditTasks && <QuickAddRow projectId={project.id} onCreated={reload} />}
              </>
            }
          >
            {rows(backlog, null)}
          </TaskList>
        </Stack>

        {/* the row that follows the pointer while dragging, with the columns of the table it came from */}
        <DragOverlay dropAnimation={dropAnimation} style={containerSx}>
          {draggedTask && (
            <TaskRowContent
              task={draggedTask}
              suggestion={suggestionFor(priorities.suggestions, draggedTask)}
              raised
              lift={!dragging.byKeyboard}
            />
          )}
        </DragOverlay>
      </DndContext>

      <TaskPanel
        project={project}
        taskId={openTaskId}
        columns={data.columns}
        members={data.members}
        labels={projectLabels(state.tasks)}
        canEdit={canEditTasks}
        onClose={() => setOpenTaskId(null)}
        onChanged={reload}
      />

      <WhyPanel insight={why} onClose={() => setWhy(null)} />

      {/* rendered from `shownDialog` (kept a moment after closing, so the window can play its close) */}
      {(shownDialog?.type === "create-sprint" || shownDialog?.type === "edit-sprint") && (
        <SprintDialog
          open={dialog?.type === shownDialog.type}
          projectId={project.id}
          sprint={shownDialog.sprint}
          members={data.members}
          onClose={closeDialog}
          onSaved={afterChange}
        />
      )}
      {shownDialog?.type === "start-sprint" && (
        <StartSprintDialog
          open={dialog?.type === "start-sprint"}
          sprint={shownDialog.sprint}
          onClose={closeDialog}
          onStarted={afterChange}
        />
      )}
      {shownDialog?.type === "delete-sprint" && (
        <ConfirmDialog
          open={dialog?.type === "delete-sprint"}
          title={`Delete ${shownDialog.sprint.name}?`}
          message={
            shownDialog.sprint.tasks.length > 0
              ? "Its tasks go back to their places in the backlog. The tasks themselves are kept."
              : "This empty sprint will be removed."
          }
          confirmLabel="Delete sprint"
          tone="danger"
          loading={removeSprint.submitting}
          error={removeSprint.error}
          onConfirm={handleDeleteSprint}
          onClose={() => {
            closeDialog();
            removeSprint.clearError();
          }}
        />
      )}

      {shownDialog?.type === "log-time" && (
        <LogTimeDialog
          open={dialog?.type === "log-time"}
          task={shownDialog.task}
          onClose={closeDialog}
          // nothing on the row changes, so say it worked
          onSaved={(entry) => {
            closeDialog();
            setNotice({ severity: "success", text: `Logged ${formatMinutes(entry.minutes)} on ${shownDialog.task.key}.` });
          }}
        />
      )}

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={notice?.severity ?? "warning"} variant="filled" onClose={() => setNotice(null)} sx={{ width: "100%" }}>
          {notice?.text}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default BacklogTab;
