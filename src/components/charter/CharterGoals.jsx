import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Box, Divider, IconButton, ListItemIcon, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import OverviewSection, { CardAction } from "../projects/overview/OverviewSection";
import { CARD_PX } from "../projects/overview/cardLayout";
import OverviewEmpty from "../projects/overview/OverviewEmpty";
import ConfirmDialog from "../general/ConfirmDialog";
import ShowAllRow from "../general/ShowAllRow";
import GoalDialog from "./GoalDialog";
import { deleteCharterGoal } from "../../api/charterApi";
import { useSubmit } from "../../hooks/useSubmit";
import { useLatched } from "../../hooks/useLatched";
import { CHARTER_ERROR_MESSAGES } from "../../constants/charter";

const dragId = (goal) => `goal-${goal.id}`;

// the list starts with this many; "Show all" opens the rest
const SHOWN_AT_FIRST = 5;

// one goal's actions: edit, move up / down (the keyboard-free way to reorder), delete
const GoalMenu = ({ goal, index, count, onEdit, onMove, onDelete }) => {
  const [anchor, setAnchor] = useState(null);
  const run = (action) => () => {
    setAnchor(null);
    action();
  };
  return (
    <>
      <IconButton size="small" aria-label={`Actions for ${goal.title}`} onClick={(e) => setAnchor(e.currentTarget)}>
        <MoreVertRoundedIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem onClick={run(onEdit)}>
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Edit
        </MenuItem>
        <MenuItem onClick={run(() => onMove(index, index - 1))} disabled={index === 0}>
          <ListItemIcon>
            <ArrowUpwardRoundedIcon fontSize="small" />
          </ListItemIcon>
          Move up
        </MenuItem>
        <MenuItem onClick={run(() => onMove(index, index + 1))} disabled={index === count - 1}>
          <ListItemIcon>
            <ArrowDownwardRoundedIcon fontSize="small" />
          </ListItemIcon>
          Move down
        </MenuItem>
        <Divider />
        <MenuItem onClick={run(onDelete)} sx={{ color: "error.main" }}>
          <ListItemIcon sx={{ color: "inherit" }}>
            <DeleteOutlineRoundedIcon fontSize="small" />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
    </>
  );
};

const GoalRow = ({ goal, index, count, editable, busy, onEdit, onMove, onDelete }) => {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: dragId(goal),
    disabled: !editable || busy,
  });

  return (
    <Box
      component="li"
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      sx={{
        position: "relative",
        bgcolor: "background.paper",
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 1 : "auto",
        "& + li": { borderTop: 1, borderColor: "divider" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, px: CARD_PX, py: 1.5 }}>
        {editable && (
          <Tooltip title="Drag to reorder">
            <IconButton
              size="small"
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              aria-label={`Reorder ${goal.title}`}
              disabled={busy}
              sx={{ cursor: "grab", touchAction: "none", mt: -0.25, ml: -1 }}
            >
              <DragIndicatorRoundedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {/* a plain, quiet numeral (01, 02...) on the title's line; the list itself is an <ol> for screen readers */}
        <Typography
          aria-hidden
          component="span"
          sx={{
            width: 24,
            flexShrink: 0,
            color: "text.disabled",
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {String(index + 1).padStart(2, "0")}
        </Typography>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, wordBreak: "break-word" }}>{goal.title}</Typography>
          {goal.successMeasure ? (
            // the measure reads in the text color; only its label is muted
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75, mt: 0.5 }}>
              <FlagOutlinedIcon sx={{ fontSize: 16, mt: "2px", color: "text.secondary" }} aria-hidden />
              <Typography variant="body2" sx={{ wordBreak: "break-word", whiteSpace: "pre-line" }}>
                <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
                  Success measure:
                </Box>{" "}
                {goal.successMeasure}
              </Typography>
            </Box>
          ) : null}
        </Box>
        {editable && (
          <GoalMenu goal={goal} index={index} count={count} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />
        )}
      </Box>
    </Box>
  );
};

// The charter's goals in their manual order. With `editable`: add, edit, delete, and reorder by dragging (mouse,
// touch or keyboard: space, arrows, space) or with Move up / down. `onReorder(from, to)` is applied optimistically
// by useCharter; `reordering` is true while it's being saved. The first SHOWN_AT_FIRST show, the rest behind "Show
// all"; the list opens by itself when a goal is added (it goes last) or moved past the shown ones, so it stays in view.
const CharterGoals = ({ project, goals, editable, reordering, onReorder, onChanged, onNotice }) => {
  const [dialog, setDialog] = useState(null); // { type: "add" | "edit" | "delete", goal? }
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? goals : goals.slice(0, SHOWN_AT_FIRST);
  const shown = useLatched(dialog);
  const remove = useSubmit(CHARTER_ERROR_MESSAGES);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const close = () => {
    setDialog(null);
    remove.clearError();
  };

  const saved = (text, { added = false } = {}) => {
    setDialog(null);
    if (added) setExpanded(true);
    onNotice(text);
    onChanged();
  };

  const move = (from, to) => {
    if (to >= SHOWN_AT_FIRST) setExpanded(true);
    onReorder(from, to);
  };

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = goals.findIndex((goal) => dragId(goal) === active.id);
    const to = goals.findIndex((goal) => dragId(goal) === over.id);
    if (from >= 0 && to >= 0) onReorder(from, to);
  };

  const confirmDelete = async () => {
    const { ok } = await remove.run(() => deleteCharterGoal(project.id, dialog.goal.id));
    if (ok) saved("Goal deleted.");
  };

  return (
    <OverviewSection
      title="Goals"
      count={goals.length}
      action={
        editable && (
          <CardAction startIcon={<AddRoundedIcon />} onClick={() => setDialog({ type: "add" })}>
            Add goal
          </CardAction>
        )
      }
    >
      {goals.length === 0 ? (
        <OverviewEmpty
          title="No goals yet."
          hint={
            editable
              ? "Write down what the project should achieve, each with a way to measure success."
              : "The project's goals will appear here once they're written down."
          }
        />
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          {/* only the shown goals can be dragged; they are the first ones, so their indexes are the list's own */}
          <SortableContext items={visible.map(dragId)} strategy={verticalListSortingStrategy}>
            <Box component="ol" aria-label="Goals" aria-busy={reordering || undefined} sx={{ listStyle: "none", m: 0, p: 0, pb: 1 }}>
              {visible.map((goal, index) => (
                <GoalRow
                  key={goal.id}
                  goal={goal}
                  index={index}
                  count={goals.length}
                  editable={editable}
                  busy={reordering}
                  onEdit={() => setDialog({ type: "edit", goal })}
                  onMove={move}
                  onDelete={() => setDialog({ type: "delete", goal })}
                />
              ))}
            </Box>
          </SortableContext>
          {goals.length > SHOWN_AT_FIRST && (
            <ShowAllRow px={CARD_PX} expanded={expanded} total={goals.length} noun="goals" onToggle={() => setExpanded((open) => !open)} />
          )}
        </DndContext>
      )}

      {/* rendered from `shown` (kept a moment after closing, so the window can play its close) */}
      {(shown?.type === "add" || shown?.type === "edit") && (
        <GoalDialog
          open={dialog?.type === shown.type}
          projectId={project.id}
          goal={shown.goal ?? null}
          onClose={close}
          onSaved={() => (shown.type === "add" ? saved("Goal added.", { added: true }) : saved("Goal saved."))}
        />
      )}
      {shown?.type === "delete" && (
        <ConfirmDialog
          open={dialog?.type === "delete"}
          tone="danger"
          title="Delete goal?"
          message={`“${shown.goal.title}” will be removed from the charter. The charter history keeps a record of it.`}
          confirmLabel="Delete"
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmDelete}
          onClose={close}
        />
      )}
    </OverviewSection>
  );
};

export default CharterGoals;
