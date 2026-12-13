import { memo, useMemo } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Box, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import UserAvatar from "../general/UserAvatar";
import BlockedMark from "../tasks/dependencies/BlockedMark";
import WontDoMark from "../tasks/WontDoMark";
import MilestoneChip from "../milestones/MilestoneChip";
import { TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { carriedOverLabel } from "../../utils/sprint";
import { formatEstimate, subtaskProgress } from "../../utils/task";
import { memberLabel } from "../../utils/people";
import { rowId } from "../tasks/dnd";
import { hoverTransition, lifted } from "../../theme/motion";

// who has the task: their face, or a dashed ring for nobody
const AssigneeFace = ({ assignee }) => (
    <Tooltip title={assignee ? memberLabel(assignee) : "Unassigned"}>
        {/* the Box holds the tooltip's ref, which UserAvatar doesn't pass on */}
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
);

// the visible card: used in the columns and as the picture that follows the pointer while dragging. Three quiet parts:
// the type and key with what to watch (Won't do, carried over, blocked) and the face; the title; then one line of facts
// (priority, points, subtasks, milestone).
// `task` comes from describeTasks (utils/task.js), so it has its `assignee` and `stage`
// `estimates`: the team plans in points (Scrum), so a task without them says so
// `raised`: the dragged copy (`lift` false for a keyboard drag, which doesn't animate)
export const BoardCardContent = ({ task, estimates = false, raised = false, lift = true, draggable = false }) => {
    const type = TASK_TYPES[task.type] ?? TASK_TYPES.TASK;
    const priority = TASK_PRIORITIES[task.priority] ?? TASK_PRIORITIES.MEDIUM;
    const estimate = formatEstimate(task.estimate);
    // subtasks aren't cards of their own (PMP-132): the parent shows how many are done
    const subtasks = subtaskProgress(task);
    // left unfinished by an earlier sprint (PMP-41)
    const carried = carriedOverLabel(task);

    return (
        <Box
            sx={{
                p: 1.5,
                bgcolor: "background.paper",
                border: 1,
                borderColor: raised ? "primary.light" : "divider",
                borderRadius: 2,
                boxShadow: 1,
                cursor: draggable ? "grab" : "pointer",
                transition: hoverTransition("border-color"),
                ...(!raised && { "&:hover": { borderColor: (theme) => alpha(theme.palette.text.primary, 0.3) } }),
                ...(raised && lifted(1.03, lift)),
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, height: 24 }}>
                <Tooltip title={type.label}>
                    <type.Icon sx={{ fontSize: 16, color: type.tone }} aria-label={type.label} />
                </Tooltip>
                <Typography
                    variant="caption"
                    noWrap
                    sx={{ flexGrow: 1, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
                >
                    {task.key}
                </Typography>
                <WontDoMark task={task} />
                {carried && (
                    <Tooltip title={carried}>
                        <Box
                            role="img"
                            aria-label={carried}
                            sx={{ display: "flex", alignItems: "center", gap: 0.25, flexShrink: 0, color: "warning.main" }}
                        >
                            <ReplayRoundedIcon sx={{ fontSize: 16 }} />
                            {task.carriedOverCount > 1 && (
                                <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                    ×{task.carriedOverCount}
                                </Typography>
                            )}
                        </Box>
                    </Tooltip>
                )}
                {/* an open blocker (PMP-45): the tooltip lists them */}
                <BlockedMark task={task} size={16} />
                <AssigneeFace assignee={task.assignee} />
            </Box>

            <Typography
                variant="body2"
                sx={{
                    mt: 0.75,
                    fontWeight: 500,
                    // done work steps back, so what's left stands out
                    color: task.stage === "DONE" ? "text.secondary" : "text.primary",
                    overflowWrap: "anywhere",
                    display: "-webkit-box",
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                }}
            >
                {task.title}
            </Typography>

            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mt: 1, height: 18, color: "text.secondary" }}>
                <Tooltip title={`${priority.label} priority`}>
                    <priority.Icon
                        sx={{ fontSize: 18, ml: "-1px", color: priority.tone }}
                        aria-label={`${priority.label} priority`}
                    />
                </Tooltip>
                {(estimate || estimates) && (
                    <Typography variant="caption" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                        {estimate ? `${estimate} ${Number(task.estimate) === 1 ? "pt" : "pts"}` : "No estimate"}
                    </Typography>
                )}
                {subtasks.total > 0 && (
                    <Tooltip title={`${subtasks.done} of ${subtasks.total} subtasks done`}>
                        <Box
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 0.5,
                                flexShrink: 0,
                                color: subtasks.done === subtasks.total ? "success.main" : "inherit",
                            }}
                        >
                            <AccountTreeOutlinedIcon sx={{ fontSize: 14 }} />
                            <Typography variant="caption" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                {subtasks.done}/{subtasks.total}
                            </Typography>
                        </Box>
                    </Tooltip>
                )}
                {task.milestone && (
                    <Box sx={{ display: "flex", minWidth: 0 }}>
                        <MilestoneChip milestone={task.milestone} />
                    </Box>
                )}
            </Box>
        </Box>
    );
};

// the wrapper's fixed styles; what changes while dragging goes in `style`, which skips the sx / Emotion work
const wrapperSx = {
    borderRadius: 2,
    outline: "none",
    "&:focus-visible": { boxShadow: (theme) => `0 0 0 2px ${theme.palette.primary.main}` },
};

// One task on the board. The whole card is dragged when `canDrag`; a click (or Enter) opens it (`onOpen(taskId)`),
// Space picks it up with the keyboard. Memoized: the tab re-renders when a drag starts or crosses into another
// column, and a card only needs to when its own props change.
const BoardCard = ({ task, estimates, canDrag, onOpen }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: rowId(task.id),
        disabled: !canDrag,
        data: { taskId: task.id },
    });

    // dnd-kit re-renders the dragged card on every pointer move (it reads the drag position from context);
    // the content only changes with the task, so the same element is reused and React skips it
    const content = useMemo(() => <BoardCardContent task={task} estimates={estimates} draggable={canDrag} />, [task, estimates, canDrag]);

    const handleKeyDown = (e) => {
        if (e.key === "Enter") onOpen(task.id);
        else listeners?.onKeyDown?.(e);
    };

    return (
        <Box
            ref={setNodeRef}
            {...attributes}
            {...listeners}
            onKeyDown={handleKeyDown}
            onClick={() => onOpen(task.id)}
            tabIndex={0}
            role="button"
            aria-label={`${task.key} ${task.title}`}
            style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.4 : 1 }}
            sx={wrapperSx}
        >
            {content}
        </Box>
    );
};

export default memo(BoardCard);