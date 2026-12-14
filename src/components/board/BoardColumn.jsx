import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Box, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import StatusIcon from "../tasks/StatusIcon";
import { TASK_STAGES } from "../../constants/tasks";
import { overWip } from "../../utils/board";
import { formatEstimate, statusFill, sumEstimates, taskStage } from "../../utils/task";
import { columnListId, rowId } from "../tasks/dnd";
import { hoverTransition } from "../../theme/motion";

// the columns share the board's width between these two; when even the narrowest don't fit, the board scrolls sideways
const MIN_WIDTH = 272;
const MAX_WIDTH = 436;

// the ⋯ button shows while its column is hovered or has the focus, and while its menu is open; always on touch screens
const menuSx = {
  flexShrink: 0,
  display: "flex",
  mr: -0.5,
  opacity: 0,
  transition: hoverTransition("opacity"),
  ".board-column:hover &, .board-column:focus-within &, &:has([aria-expanded='true'])": { opacity: 1 },
  "@media (hover: none)": { opacity: 1 },
};

// One board column, open on the page (no box around it): its name with the status's circle, how many tasks and points
// it holds, a line, then its cards, which accept dropped tasks. `columns` is the whole board, for the circle.
// `all` is the column's real tasks: filters can hide cards, but the count and the WIP limit stay true.
// `highlight` marks it as the place a dragged task will land. `showWip`: the board has WIP limits (Kanban); Scrum never
// shows them. Over the limit the "4 / 3" turns red, the limit never blocks a move.
// `toolbar` sits over the cards and doesn't scroll (the Kanban quick add), `menu` is the column's actions button (edit,
// move, WIP limit, delete). `dropHint` draws the empty text as a drop area.
// The column is 8px wider than its content on each side: room for the highlight and the cards' shadows.
const BoardColumn = ({ column, columns, all, highlight, emptyText, dropHint = false, showWip = false, toolbar, menu, children }) => {
  const { setNodeRef } = useDroppable({ id: columnListId(column.id), data: { column: true, statusId: column.id } });
  const count = all.length;
  const points = sumEstimates(all);
  const limited = showWip && column.wipLimit != null;
  const over = limited && overWip(column, count);
  const stage = TASK_STAGES[taskStage(column.id, columns)];

  return (
    <Box
      component="section"
      aria-label={column.name}
      className="board-column"
      sx={{
        flex: "1 1 0",
        minWidth: MIN_WIDTH,
        maxWidth: MAX_WIDTH,
        display: "flex",
        flexDirection: "column",
        borderRadius: 3,
        bgcolor: highlight ? (theme) => alpha(theme.palette.primary.main, 0.06) : "transparent",
        outline: "2px solid",
        outlineColor: highlight ? "primary.main" : "transparent",
        outlineOffset: -2,
        transition: hoverTransition("background-color", "outline-color"),
      }}
    >
      <Box
        sx={{
          mx: 1,
          px: 0.5,
          height: 44,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <StatusIcon fill={statusFill(column.id, columns)} tone={stage.tone} />
        <Typography component="h3" noWrap sx={{ fontSize: 14, fontWeight: 600, minWidth: 0 }}>
          {column.name}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", flexShrink: 0, flexGrow: 1, fontVariantNumeric: "tabular-nums" }}>
          {limited ? (
            <Tooltip title={over ? `Over the work-in-progress limit of ${column.wipLimit}` : "Tasks / work-in-progress limit"}>
              <Box component="span" sx={over ? { color: "error.main", fontWeight: 600 } : undefined}>
                {count} / {column.wipLimit}
              </Box>
            </Tooltip>
          ) : (
            count
          )}
          {points > 0 && ` · ${formatEstimate(points)} ${points === 1 ? "pt" : "pts"}`}
        </Typography>
        {menu && <Box sx={menuSx}>{menu}</Box>}
      </Box>

      {toolbar && <Box sx={{ px: 1, pt: 1.5, flexShrink: 0 }}>{toolbar}</Box>}

      <SortableContext items={column.tasks.map((task) => rowId(task.id))} strategy={verticalListSortingStrategy}>
        {/* the board gives every column the screen's height: the header stays, the cards scroll */}
        <Box
          ref={setNodeRef}
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1,
            px: 1,
            pt: toolbar ? 1 : 1.5,
            pb: 1.5,
            minHeight: 120,
            flex: "1 1 auto",
            overflowY: "auto",
            overscrollBehavior: "contain",
            scrollbarWidth: "thin",
            // a column that scrolls keeps its cards' height instead of squeezing them
            "& > *": { flexShrink: 0 },
          }}
        >
          {column.tasks.length === 0 ? (
            <Box
              sx={{
                minHeight: 64,
                px: 2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                ...(dropHint && {
                  border: "1px dashed",
                  borderColor: highlight ? "primary.main" : "divider",
                  borderRadius: 2,
                  transition: hoverTransition("border-color"),
                }),
              }}
            >
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {emptyText}
              </Typography>
            </Box>
          ) : (
            children
          )}
        </Box>
      </SortableContext>
    </Box>
  );
};

export default BoardColumn;
