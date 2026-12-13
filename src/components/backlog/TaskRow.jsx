import { memo, useMemo, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Box, ButtonBase, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import UserAvatar from "../general/UserAvatar";
import StatusIcon from "../tasks/StatusIcon";
import BlockedMark from "../tasks/dependencies/BlockedMark";
import WontDoMark from "../tasks/WontDoMark";
import { TASK_PRIORITIES, TASK_STAGES, TASK_TYPES } from "../../constants/tasks";
import { carriedOverLabel } from "../../utils/sprint";
import { formatEstimate, labelTone } from "../../utils/task";
import { memberLabel } from "../../utils/people";
import { rowId } from "../tasks/dnd";
import { hoverTransition, lifted, pressable } from "../../theme/motion";
import MilestoneChip from "../milestones/MilestoneChip";
import { GUTTER, KEY_WIDTH, ROW_GAP, ROW_HEIGHT, fromFullSx, fromMediumSx, fromRoomySx, fromWideSx, gridSx, revealSx, titleSx } from "./rowLayout";

// a label as a small outlined pill with its colored dot; the others behind "+N"
const LabelCell = ({ labels }) =>
  labels.length > 0 && (
    <>
      <Box
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          minWidth: 0,
          height: 22,
          px: 1,
          border: 1,
          borderColor: "divider",
          borderRadius: 999,
        }}
      >
        <Box sx={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, bgcolor: labelTone(labels[0]) }} />
        <Typography variant="caption" color="text.secondary" noWrap>
          {labels[0]}
        </Typography>
      </Box>
      {labels.length > 1 && (
        <Tooltip title={labels.slice(1).join(", ")}>
          <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
            +{labels.length - 1}
          </Typography>
        </Tooltip>
      )}
    </>
  );

// the person's face, or a dashed ring for nobody, and their name where the table is wide enough
const AssigneeCell = ({ assignee }) => {
  const name = assignee ? memberLabel(assignee) : "Unassigned";

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
      {/* the Box holds the tooltip's ref, which UserAvatar doesn't pass on */}
      <Tooltip title={name}>
        <Box sx={{ display: "flex", flexShrink: 0 }}>
          {assignee ? (
            <UserAvatar user={assignee} size={24} />
          ) : (
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                border: 1,
                borderStyle: "dashed",
                borderColor: "text.disabled",
                color: "text.disabled",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <PersonOutlineIcon sx={{ fontSize: 14 }} />
            </Box>
          )}
        </Box>
      </Tooltip>
      <Box sx={{ ...fromWideSx, minWidth: 0 }}>
        <Typography variant="body2" noWrap color="text.secondary">
          {name}
        </Typography>
      </Box>
    </Box>
  );
};

// the visible row: used in the lists and as the picture that follows the pointer while dragging.
// `task` comes from describeTasks (utils/task.js), so it has its `assignee`, `stage` and `fill`
// `raised`: the dragged copy (`lift` false for a keyboard drag, which doesn't animate)
export const TaskRowContent = ({ task, handle, onOpen, actions, raised = false, lift = true }) => {
  const type = TASK_TYPES[task.type] ?? TASK_TYPES.TASK;
  const priority = TASK_PRIORITIES[task.priority] ?? TASK_PRIORITIES.MEDIUM;
  const stage = TASK_STAGES[task.stage] ?? TASK_STAGES.TODO;
  const estimate = formatEstimate(task.estimate);
  // left unfinished by an earlier sprint (PMP-41); a closed sprint puts it at the top of the backlog
  const carried = carriedOverLabel(task);

  return (
    <Box
      className={raised ? "backlog-row is-raised" : "backlog-row"}
      // the whole row opens the task; from the keyboard it's the title's button, whose click comes up to here
      onClick={onOpen}
      sx={{
        ...gridSx,
        minHeight: ROW_HEIGHT,
        bgcolor: "background.paper",
        borderBottom: 1,
        borderColor: "divider",
        cursor: "pointer",
        transition: hoverTransition("background-color"),
        // a row is wide, so it lifts less than a card
        ...(raised && { border: 1, borderColor: "primary.light", borderRadius: 2, ...lifted(1.01, lift) }),
        "&:hover": { bgcolor: raised ? "background.paper" : "action.hover" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
        {/* the handle lives in the gutter left of the names, so it never pushes a row in */}
        <Box
          onClick={(e) => e.stopPropagation()}
          sx={{ width: GUTTER, flexShrink: 0, display: "flex", justifyContent: "center", cursor: "default" }}
        >
          {handle ?? (raised && <DragIndicatorIcon fontSize="small" sx={{ color: "text.secondary" }} />)}
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: ROW_GAP, minWidth: 0, flexGrow: 1 }}>
          <Tooltip title={type.label}>
            <type.Icon fontSize="small" sx={{ color: type.tone, flexShrink: 0 }} aria-label={type.label} />
          </Tooltip>
          <Box sx={{ ...fromMediumSx, width: KEY_WIDTH, flexShrink: 0 }}>
            <Typography variant="body2" color="text.secondary" noWrap sx={{ fontVariantNumeric: "tabular-nums" }}>
              {task.key}
            </Typography>
          </Box>
          {/* the title and the marks about it right after it: closed as Won't do when the project was completed, an
              open blocker (PMP-45, its tooltip lists them) and carried over from an earlier sprint */}
          <ButtonBase
            sx={{
              minWidth: 0,
              justifyContent: "flex-start",
              gap: 1,
              textAlign: "left",
              py: 0.75,
              borderRadius: 1,
              ...pressable(0.98),
            }}
          >
            <Typography
              // done work steps back, so what's left stands out
              sx={{ ...titleSx, fontWeight: 500, minWidth: 0, color: task.stage === "DONE" ? "text.secondary" : "text.primary" }}
            >
              {task.title}
            </Typography>
            <WontDoMark task={task} />
            <BlockedMark task={task} size={16} />
            {carried && (
              <Tooltip title={carried}>
                <Box
                  component="span"
                  role="img"
                  aria-label={carried}
                  sx={{ display: "inline-flex", alignItems: "center", gap: 0.25, flexShrink: 0, color: "warning.main" }}
                >
                  <ReplayRoundedIcon sx={{ fontSize: 16 }} />
                  <Typography component="span" variant="caption" sx={{ color: "inherit", fontWeight: 600 }}>
                    {task.carriedOverCount > 1 ? `×${task.carriedOverCount}` : ""}
                  </Typography>
                </Box>
              </Tooltip>
            )}
          </ButtonBase>
        </Box>
      </Box>

      <Box sx={{ ...fromMediumSx, alignItems: "center", gap: 1, minWidth: 0 }}>
        <StatusIcon fill={task.fill ?? 0} tone={stage.tone} />
        <Typography variant="body2" noWrap>
          {task.statusName}
        </Typography>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
        <Tooltip title={`${priority.label} priority`}>
          <priority.Icon fontSize="small" sx={{ color: priority.tone, flexShrink: 0 }} aria-label={`${priority.label} priority`} />
        </Tooltip>
        <Box aria-hidden sx={{ ...fromWideSx, minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary" noWrap>
            {priority.label}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ ...fromRoomySx, alignItems: "center", gap: 0.75, minWidth: 0 }}>
        <LabelCell labels={task.labels} />
      </Box>
      <Box sx={{ ...fromFullSx, minWidth: 0 }}>{task.milestone && <MilestoneChip milestone={task.milestone} />}</Box>
      <Tooltip title={estimate ? "Story points" : "No estimate"}>
        <Typography
          variant="body2"
          sx={{
            textAlign: "center",
            fontWeight: 500,
            fontVariantNumeric: "tabular-nums",
            color: estimate ? "text.primary" : "text.disabled",
          }}
        >
          {estimate || "–"}
        </Typography>
      </Tooltip>
      <AssigneeCell assignee={task.assignee} />
      {/* the menu's clicks come up through React even from its popup: they aren't clicks on the row */}
      <Box onClick={(e) => e.stopPropagation()} sx={{ display: "flex", cursor: "default" }}>
        {actions}
      </Box>
    </Box>
  );
};

// the row's "..." button and its menu: Open details, Log time (when `onLogTime` is given) and the moves, asked from
// `getMoves` only while it's open
const RowActions = ({ task, sprintId, getMoves, onMove, onOpen, onLogTime }) => {
  const [anchor, setAnchor] = useState(null);
  const moves = anchor ? getMoves(task, sprintId) : [];

  const pick = (move) => {
    setAnchor(null);
    if (move) onMove(move);
    else onOpen(task.id);
  };

  const logTime = () => {
    setAnchor(null);
    onLogTime(task);
  };

  return (
    <>
      <IconButton
        size="small"
        aria-label={`Actions for ${task.key}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={revealSx}
      >
        <MoreHorizIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem onClick={() => pick(null)}>Open details</MenuItem>
        {onLogTime && <MenuItem onClick={logTime}>Log time</MenuItem>}
        {moves.map((move) => (
          <MenuItem key={move.label} onClick={() => pick(move)}>
            {move.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

// One task in the backlog or a sprint (`sprintId`, null = backlog). It can be dragged by its handle when `canDrag`;
// `getMoves(task, sprintId)` gives the same moves ({ label, sprintId, afterTaskId }) as menu items, for touch and
// keyboard users, and `onMove(move)` / `onOpen(taskId)` act on them; `onLogTime(task)` (only for someone who may log
// time) opens the Log time window. Memoized: the tab re-renders when a drag starts or crosses into another list, and a
// row only needs to when its own props change.
const TaskRow = ({ task, sprintId, canDrag, getMoves, onMove, onOpen, onLogTime }) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: rowId(task.id),
    disabled: !canDrag,
    data: { taskId: task.id },
  });

  // dnd-kit re-renders the dragged row on every pointer move (it reads the drag position from context);
  // none of these inputs change then, so the same element is reused and React skips the row's content
  const content = useMemo(
    () => (
      <TaskRowContent
        task={task}
        handle={
          canDrag ? (
            <IconButton
              ref={setActivatorNodeRef}
              size="small"
              aria-label={`Move ${task.key}`}
              sx={{ ...revealSx, cursor: "grab", color: "text.disabled", "&:hover": { color: "text.secondary" } }}
              {...attributes}
              {...listeners}
            >
              <DragIndicatorIcon fontSize="small" />
            </IconButton>
          ) : null
        }
        onOpen={() => onOpen(task.id)}
        actions={
          <RowActions task={task} sprintId={sprintId} getMoves={getMoves} onMove={onMove} onOpen={onOpen} onLogTime={onLogTime} />
        }
      />
    ),
    [task, sprintId, canDrag, getMoves, onMove, onOpen, onLogTime, attributes, listeners, setActivatorNodeRef],
  );

  return (
    <Box
      ref={setNodeRef}
      // what changes while dragging goes in `style`, which skips the sx / Emotion work
      style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.4 : 1, position: "relative" }}
    >
      {content}
    </Box>
  );
};

export default memo(TaskRow);
