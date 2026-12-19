import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Alert, Box, Button, Paper, Snackbar, Typography } from "@mui/material";
import ViewColumnOutlinedIcon from "@mui/icons-material/ViewColumnOutlined";
import LoadState from "../general/LoadState";
import TaskPanel from "../tasks/TaskPanel";
import MoveConfirmDialog from "../tasks/MoveConfirmDialog";
import NoWorkAccess from "../tasks/NoWorkAccess";
import TaskFilterBar from "../tasks/filters/TaskFilterBar";
import { collisionDetection, isBelow, dropAnimationFor, DND_MEASURING } from "../tasks/dnd";
import TaskRiskProvider from "../assistant/TaskRiskProvider";
import { loadWork } from "../tasks/loadWork";
import BoardColumn from "./BoardColumn";
import BoardSkeleton from "./BoardSkeleton";
import QuickAddCard from "./QuickAddCard";
import BoardCard, { BoardCardContent } from "./BoardCard";
import SprintBoardHeader from "./SprintBoardHeader";
import CompleteSprintDialog from "./CompleteSprintDialog";
import CancelSprintDialog from "./CancelSprintDialog";
import AddColumnButton from "./AddColumnButton";
import { useColumnConfig } from "./useColumnConfig";
import { moveOnBoard } from "../../api/tasksApi";
import { useAsync } from "../../hooks/useAsync";
import { useFillViewport } from "../../hooks/useFillViewport";
import { useLatched } from "../../hooks/useLatched";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { useProjectWorkStream } from "../../hooks/useProjectWorkStream";
import { useTaskFilterMatches } from "../../hooks/useTaskFilterMatches";
import { useTaskPanelView } from "../../hooks/useTaskPanelView";
import { PERMISSIONS } from "../../constants/projects";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { errorMessage } from "../../utils/apiError";
import { can, projectTabPath } from "../../utils/project";
import { boardMove, groupByColumn, wipWarningText } from "../../utils/board";
import { sprintEndedText, sprintPath } from "../../utils/sprint";
import { projectLabels, taskStage } from "../../utils/task";
import { confirmedSave, saveConfirmation } from "../../utils/dependency";
import { EMPTY_TASK_FILTERS } from "../../utils/taskFilters";
import { reveal, revealChildren } from "../../theme/motion";
import { listMilestones } from "../../api/milestonesApi";

// Scrum without an active sprint: nothing to work on yet, the sprint is started from the backlog.
// `onOpenSettings` (people who configure the board) links to the columns in Settings, which work without a sprint
const NoActiveSprint = ({ onOpenBacklog, onOpenSettings }) => (
  <Paper elevation={0} sx={{ p: { xs: 4, sm: 6 }, textAlign: "center", border: 1, borderColor: "divider" }}>
    <ViewColumnOutlinedIcon sx={{ fontSize: 40, color: "text.secondary", mb: 1 }} />
    <Typography variant="h6" sx={{ fontWeight: 700 }}>
      No active sprint
    </Typography>
    <Typography sx={{ color: "text.secondary", mt: 0.5, mb: 2.5, maxWidth: 480, mx: "auto" }}>
      The board shows the work of the running sprint. Plan a sprint in the backlog and start it to see its tasks here.
    </Typography>
    <Box sx={{ display: "flex", justifyContent: "center", gap: 1, flexWrap: "wrap" }}>
      <Button variant="contained" onClick={onOpenBacklog}>
        Go to backlog
      </Button>
      {onOpenSettings && (
        <Button variant="outlined" onClick={onOpenSettings}>
          Configure columns
        </Button>
      )}
    </Box>
  </Paper>
);

// The Board tab. Scrum (R15): the active sprint's tasks by column, with its progress, Complete sprint (Scrum Master) and
// Cancel sprint (Product Owner / Project Manager); after either, the sprint's own page shows what was saved (PMP-41).
// Kanban (R16): every task by column, with the work-in-progress limits (soft: a move past one still happens,
// the column turns red and a warning shows). Anyone with EDIT_TASKS drags cards across and within columns.
// People with CONFIGURE_BOARD (Project Manager, workspace admin) configure the columns from their menus
// (useColumnConfig: add, edit, move, WIP limit, delete), each saved by the backend, then the board reloads.
// `writable` is false in an archived project or workspace, which makes everything read-only.
// `taskVersion` goes up when a task is created outside the tab (the project header's Create task window). A Kanban board
// also adds one by title, at the top of its first column (QuickAddCard): new tasks start there.
// `filters` come from the filter bar (shared with the Backlog): the backend says which tasks match, the board shows
// only those, while the counts, WIP limits, sprint progress and drop positions keep using every task.
// `onOpenSettings` opens Settings → Board columns, which also works without an active sprint.
const BoardTab = ({
  project,
  writable,
  taskVersion = 0,
  filters,
  onFiltersChange,
  onOpenBacklog,
  onOpenSettings,
}) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const { workspace } = useWorkspaceAccess();
  const navigate = useNavigate();
  // a reload, not a dependency: the board stays on screen while the new task loads in
  const boardState = useAsync((signal) => loadWork(project, "board", signal), [project.id], {
    enabled: canView,
    fallback: "Couldn't load the board. Please try again.",
    messages: TASK_ERROR_MESSAGES,
  });
  const { reload: reloadBoard } = boardState;
  // no filter requests for someone who can't see the work
  const match = useTaskFilterMatches(project.id, "board", canView ? filters : EMPTY_TASK_FILTERS);
  const milestonesState = useAsync((signal) => listMilestones(project.id, signal), [project.id], {
    enabled: canView,
  });
  const { reload: reloadMatches } = match;
  // only changes while the tab is open: the first load already has every task created before it
  const seenTaskVersion = useRef(taskVersion);
  useEffect(() => {
    if (taskVersion === seenTaskVersion.current) return;
    seenTaskVersion.current = taskVersion;
    reloadBoard();
    reloadMatches(); // the new task may match the filters
  }, [taskVersion, reloadBoard, reloadMatches]);
  // moves show at once and are sent in the background; the loaded data wins again after the next load
  const [optimistic, setOptimistic] = useState({ source: null, tasks: null });
  const [openTaskId, setOpenTaskId] = useState(null);
  const [panelView, setPanelView] = useTaskPanelView(); // a card opens in the center window or the sidebar
  const [ending, setEnding] = useState(null); // the open window that ends the sprint: "complete" | "cancel"
  const [notice, setNotice] = useState(null); // { text, severity }
  // how the copy lands when it's dropped (set when a drag starts: keyboard drags don't animate)
  const [dropAnimation, setDropAnimation] = useState(null);
  const [pendingMoves, setPendingMoves] = useState(0);
  const [dragging, setDragging] = useState(null); // { taskId, fromStatusId, byKeyboard }
  const [overStatusId, setOverStatusId] = useState(null);
  // { move, before, confirmation }: a move the backend wants confirmed (a blocked task going forward, or a parent
  // with open subtasks going into Done), waiting for a yes
  const [confirmMove, setConfirmMove] = useState(null);
  // the windows render from these (kept a moment after closing, so they can play their close)
  const shownConfirm = useLatched(confirmMove);
  const shownEnding = useLatched(ending);
  // the columns fill the rest of the screen and scroll inside, so the page doesn't
  const [columnsRef, columnsHeight] = useFillViewport();
  const sensors = useSensors(
    // a short move before dragging starts, so clicks on a card still open it
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // Enter opens a card, so only Space picks it up
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  useProjectWorkStream({
    projectId: project.id,
    enabled: canView,
    paused: Boolean(dragging) || pendingMoves > 0 || Boolean(confirmMove) || boardState.loading || match.loading,
    onChange: () => {
      reloadBoard();
      reloadMatches();
      milestonesState.reload();
    },
  });

  const data = boardState.data;
  const scrum = project.template === "SCRUM";
  // every task of the project (a Scrum board shows only the sprint's), with the moves made since the last load
  const allTasks = !data ? [] : optimistic.source === data && optimistic.tasks ? optimistic.tasks : data.tasks;
  // a change can change what matches too
  const reload = () => {
    reloadBoard();
    reloadMatches();
  };
  // configuring the columns (R16), shared with the project's Settings (useColumnConfig)
  const columnConfig = useColumnConfig({
    projectId: project.id,
    columns: data?.columns ?? [],
    kanban: !scrum,
    wipEnabled: Boolean(data?.board.wipLimitsEnabled),
    // what a deleted column's tasks need a new place for. The loaded list follows each drag at once, the board's
    // `taskCount` is from the last load; the larger one is never too few. Subtasks only come as a count
    contentsOf: (column) => ({
      tasks: Math.max(allTasks.filter((task) => task.statusId === column.id).length, column.taskCount ?? 0),
      subtasks: column.subtaskCount ?? 0,
    }),
    onChanged: reload,
    onNotice: setNotice,
  });

  if (!canView) return <NoWorkAccess />;

  if (!data) {
    if (!boardState.error) return <BoardSkeleton />;
    return (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider" }}>
        <LoadState error={boardState.error} onRetry={boardState.reload} />
      </Paper>
    );
  }

  // configuring the columns: the backend checks every rule again, `columnRules` only hides what it would refuse
  const canConfigure = writable && can(project, PERMISSIONS.CONFIGURE_BOARD);
  const sprint = scrum ? data.sprints.find((s) => s.status === "ACTIVE") : null;
  if (scrum && !sprint) {
    return <NoActiveSprint onOpenBacklog={onOpenBacklog} onOpenSettings={canConfigure ? onOpenSettings : null} />;
  }

  const { columns, members } = data;
  // a Scrum board holds only the active sprint's tasks, a Kanban board all of them
  const inSprint = sprint && new Set(sprint.taskIds);
  const tasks = inSprint ? allTasks.filter((task) => inSprint.has(task.id)) : allTasks;
  // `board` has every task (drop positions, counts); `shownBoard` only the ones the filters keep
  const board = groupByColumn(columns, tasks);
  const visible = match.matches ? tasks.filter((task) => match.matches.has(task.id)) : tasks;
  const shownBoard = match.matches ? groupByColumn(columns, visible) : board;
  const canMove = writable && can(project, PERMISSIONS.EDIT_TASKS);
  // ending the sprint: completing is the Scrum Master's, cancelling the Product Owner's / Project Manager's
  const canComplete = writable && can(project, PERMISSIONS.MANAGE_SPRINTS);
  const canCancel = writable && can(project, PERMISSIONS.CANCEL_SPRINTS);
  const wipEnabled = Boolean(data.board.wipLimitsEnabled);

  const lookup = (taskId) => tasks.find((task) => task.id === taskId);
  const columnTasks = (statusId) => board.find((column) => column.id === statusId).tasks;

  // a WIP limit never blocks a move: a saved task with a `wipWarning` moved into a column that is now over its limit
  const warnOverWip = (saved) => {
    const text = wipWarningText(saved?.wipWarning, columns);
    if (text) setNotice({ severity: "warning", text });
  };

  // sends a move that already shows; `before` is the task list to go back to if it's refused. A move the backend
  // wants confirmed (a blocked task going forward, a parent with open subtasks going into Done) stays where it was
  // dropped while the user confirms (confirmMove); the retry keeps the flags of earlier confirmations
  const sendMove = async (move, before) => {
    setPendingMoves((n) => n + 1);
    try {
      warnOverWip(await moveOnBoard(project.id, move.taskId, move));
      // into another column: a task reaching or leaving Done can block or unblock other cards (PMP-45), whose
      // Blocked marks come from the server, so the board loads again (it stays on screen meanwhile)
      const was = before.find((task) => task.id === move.taskId);
      if (was && was.statusId !== move.statusId) reload();
    } catch (err) {
      const confirmation = saveConfirmation(err);
      if (confirmation && !move[confirmation.flag]) {
        setConfirmMove({ move, before, confirmation });
        return;
      }
      setOptimistic({ source: data, tasks: before });
      setNotice({ severity: "error", text: errorMessage(err, "Couldn't move the task. Please try again.", TASK_ERROR_MESSAGES) });
    } finally {
      setPendingMoves((n) => n - 1);
    }
  };

  // move = { taskId, statusId, afterTaskId (null = first in the column) }
  const applyMove = (move) => {
    const before = allTasks;
    // only the moved task gets a new object (and its new stage); the other cards keep theirs and skip re-rendering
    const moved = boardMove(allTasks, columns, move).map((task) =>
      task.id === move.taskId ? { ...task, stage: taskStage(task.statusId, columns) } : task,
    );
    setOptimistic({ source: data, tasks: moved });
    sendMove(move, before);
  };

  const moveAnyway = () => {
    const { move, before, confirmation } = confirmMove;
    setConfirmMove(null);
    sendMove(confirmedSave(move, confirmation), before);
  };

  const cancelMove = () => {
    setOptimistic({ source: data, tasks: confirmMove.before });
    setConfirmMove(null);
  };
  const confirmTask = shownConfirm && allTasks.find((task) => task.id === shownConfirm.move.taskId);

  // what a drop landed on: { statusId, overTaskId } (overTaskId null = the column itself), or null
  const dropTarget = (over) => {
    const target = over?.data.current;
    if (!target) return null;
    if (target.column) return { statusId: target.statusId, overTaskId: null };
    const task = lookup(target.taskId);
    return task ? { statusId: task.statusId, overTaskId: task.id } : null;
  };

  const handleDragStart = ({ active, activatorEvent }) => {
    const task = lookup(active.data.current.taskId);
    // a keyboard drag doesn't animate its pickup
    const byKeyboard = activatorEvent instanceof KeyboardEvent;
    setDropAnimation(dropAnimationFor(byKeyboard));
    setDragging(task && { taskId: task.id, fromStatusId: task.statusId, byKeyboard });
  };

  const handleDragOver = ({ over }) => setOverStatusId(dropTarget(over)?.statusId ?? null);

  const handleDragEnd = ({ active, over }) => {
    setDragging(null);
    setOverStatusId(null);
    const target = dropTarget(over);
    const task = lookup(active.data.current.taskId);
    if (!target || !task) return;

    const list = columnTasks(target.statusId);
    let afterTaskId;
    if (target.statusId === task.statusId) {
      if (target.overTaskId === null) return; // dropped on its own column's empty space
      const from = list.findIndex((t) => t.id === task.id);
      const to = list.findIndex((t) => t.id === target.overTaskId);
      if (from === to) return;
      afterTaskId = arrayMove(list, from, to)[to - 1]?.id ?? null;
    } else if (target.overTaskId !== null) {
      // into another column: before the card it was dropped on, or after it when dropped on its lower half
      const overIndex = list.findIndex((t) => t.id === target.overTaskId);
      afterTaskId = isBelow(active, over) ? target.overTaskId : (list[overIndex - 1]?.id ?? null);
    } else {
      afterTaskId = list.at(-1)?.id ?? null; // on the column itself: at its end
    }
    applyMove({ taskId: task.id, statusId: target.statusId, afterTaskId });
  };

  const handleDragCancel = () => {
    setDragging(null);
    setOverStatusId(null);
  };

  const draggedTask = dragging && lookup(dragging.taskId);

  // completed or cancelled: on to the sprint's own page, which shows what was saved, with the message on top, and asks
  // a manager to start the retrospective. The board, backlog and Sprints tab load fresh when opened again, so nothing
  // is patched here
  const handleEnded = (result) => {
    const text = sprintEndedText(result, ending === "cancel" ? "cancelled" : "completed");
    setEnding(null);
    navigate(sprintPath(workspace, project, result.sprint.id), { state: { notice: text, askRetro: true } });
  };

  // someone else ended the sprint meanwhile, or the project became read-only: say so and show what's there now
  const handleGone = (text) => {
    setEnding(null);
    setNotice({ severity: "error", text });
    reload();
  };

  // the header and filters come in first, then the columns from left to right (once, when the board arrives)
  return (
    <TaskRiskProvider project={project}>
    <Box>
      <Box sx={reveal(0)}>
        <TaskFilterBar
          multiAssignee
          filters={filters}
          onChange={onFiltersChange}
          members={members}
          columns={columns}
          labels={projectLabels(allTasks)}
          match={match}
          milestones={milestonesState.data?.milestones ?? []}
          shown={visible.length}
          total={tasks.length}
          // on the filter row's right, Scrum only: the active sprint (its details, time left, progress, Complete / Cancel
          // sprint), like Jira's board. Create task is the project header's, on every tab
          actions={
            sprint ? (
              <SprintBoardHeader
                sprint={sprint}
                tasks={tasks}
                overdue={data.board.activeSprint?.overdue}
                canComplete={canComplete}
                canCancel={canCancel}
                burndownPath={`${projectTabPath(workspace, project, "reports")}/burndown?sprint=${sprint.id}`}
                onCompleteSprint={() => setEnding("complete")}
                onCancelSprint={() => setEnding("cancel")}
              />
            ) : null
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
        {/* the columns share the width, and the board scrolls sideways when they don't fit; they all end at the
            bottom of the screen and their cards scroll inside them. Their 8px of room hangs out on both sides, so
            the names and cards sit on the page's edges */}
        <Box
          ref={columnsRef}
          sx={{
            display: "flex",
            alignItems: "stretch",
            gap: 0.5,
            mx: -1,
            overflowX: "auto",
            scrollbarWidth: "thin",
            boxSizing: "border-box",
            height: columnsHeight ?? "auto",
            ...revealChildren(1),
          }}
        >
          {shownBoard.map((column, index) => (
            <BoardColumn
              key={column.id}
              column={column}
              columns={columns}
              all={board[index].tasks}
              showWip={wipEnabled}
              highlight={Boolean(dragging) && overStatusId === column.id && dragging.fromStatusId !== column.id}
              emptyText={
                match.matches && board[index].tasks.length > 0
                  ? "No matching tasks"
                  : canMove
                    ? "Drop tasks here"
                    : "No tasks"
              }
              dropHint={canMove && board[index].tasks.length === 0}
              toolbar={!scrum && canMove && index === 0 && <QuickAddCard projectId={project.id} onCreated={reload} />}
              // the unfiltered column: a filter can hide its tasks, not change what it holds
              menu={canConfigure && columnConfig.menu(board[index])}
            >
              {column.tasks.map((task) => (
                <BoardCard key={task.id} task={task} estimates={scrum} canDrag={canMove} onOpen={setOpenTaskId} />
              ))}
            </BoardColumn>
          ))}
          {canConfigure && <AddColumnButton compact full={columnConfig.full} onClick={columnConfig.add} />}
        </Box>

        {/* the card that follows the pointer while dragging */}
        <DragOverlay dropAnimation={dropAnimation}>
          {draggedTask && <BoardCardContent task={draggedTask} estimates={scrum} raised lift={!dragging.byKeyboard} draggable />}
        </DragOverlay>
      </DndContext>

      <TaskPanel
        project={project}
        taskId={openTaskId}
        view={panelView}
        onViewChange={setPanelView}
        columns={columns}
        members={members}
        labels={projectLabels(allTasks)}
        canEdit={writable && can(project, PERMISSIONS.EDIT_TASKS)}
        onClose={() => setOpenTaskId(null)}
        onChanged={(saved) => {
          reload();
          warnOverWip(saved);
        }}
      />

      {confirmTask && (
        <MoveConfirmDialog
          open={Boolean(confirmMove)}
          task={confirmTask}
          confirmation={shownConfirm.confirmation}
          columnName={columns.find((column) => column.id === shownConfirm.move.statusId)?.name}
          onConfirm={moveAnyway}
          onClose={cancelMove}
        />
      )}

      {shownEnding === "complete" && sprint && (
        <CompleteSprintDialog open={ending === "complete"} sprint={sprint} onClose={() => setEnding(null)} onEnded={handleEnded} onGone={handleGone} />
      )}
      {shownEnding === "cancel" && sprint && (
        <CancelSprintDialog open={ending === "cancel"} sprint={sprint} onClose={() => setEnding(null)} onEnded={handleEnded} onGone={handleGone} />
      )}

      {columnConfig.dialogs}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={notice?.severity ?? "success"} variant="filled" onClose={() => setNotice(null)} sx={{ width: "100%" }}>
          {notice?.text}
        </Alert>
      </Snackbar>
    </Box>
    </TaskRiskProvider>
  );
};

export default BoardTab;
