import { useId, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Box, Paper, Typography } from "@mui/material";
import { listId, rowId } from "../tasks/dnd";
import { GUTTER, containerSx, fromFullSx, gridSx, wideGridOnlySx } from "./rowLayout";
import { hoverTransition } from "../../theme/motion";

const ColumnName = ({ children, sx }) => (
  <Typography variant="caption" noWrap sx={{ color: "text.secondary", fontWeight: 500, ...sx }}>
    {children}
  </Typography>
);

// The column names over the rows, only on a wide table: on narrower ones the cells are marks that speak for
// themselves. Hidden from screen readers, every cell has a label of its own.
const ColumnNames = () => (
  <Box aria-hidden sx={[gridSx, wideGridOnlySx, { minHeight: 28, pb: 0.5 }]}>
    <ColumnName sx={{ pl: `${GUTTER}px` }}>Task</ColumnName>
    <ColumnName>Status</ColumnName>
    <ColumnName>Priority</ColumnName>
    <ColumnName>Label</ColumnName>
    <ColumnName sx={fromFullSx}>Milestone</ColumnName>
    <ColumnName sx={{ textAlign: "center" }}>Points</ColumnName>
    <ColumnName>Assignee</ColumnName>
  </Box>
);

// One list (a sprint or the backlog) as a card: its heading, the column names, an optional `toolbar` row (the
// backlog's quick add), then the rows, which accept dropped tasks.
// `header(fold)` draws the heading; `fold` ({ open, onToggle, contentId }) is for the arrow that folds the card down
// to it, and a folded card still takes drops (at the list's end).
// `highlight` marks the card as the place a dragged task will land. An empty list keeps a slim dashed drop area with
// `emptyText` and an optional `emptyAction`. `droppable` false makes it a placeholder that takes no drops and
// doesn't fold (the sprint card before any sprint exists).
const TaskList = ({ sprintId, tasks, header, toolbar, highlight, emptyText, emptyAction, droppable = true, children }) => {
  const { setNodeRef } = useDroppable({ id: listId(sprintId), data: { list: true, sprintId }, disabled: !droppable });
  const [open, setOpen] = useState(true);
  const contentId = useId();
  const fold = droppable ? { open, onToggle: () => setOpen((prev) => !prev), contentId } : undefined;

  return (
    <Paper
      component="section"
      elevation={0}
      // folded, the whole card is the drop target; open, it's the rows
      ref={open ? undefined : setNodeRef}
      sx={{
        ...containerSx,
        border: 1,
        borderColor: "divider",
        // the rows' hover fill follows the card's corners
        overflow: "hidden",
        outline: "2px solid",
        outlineColor: highlight ? "primary.main" : "transparent",
        outlineOffset: -1,
        transition: hoverTransition("outline-color"),
      }}
    >
      {header(fold)}
      <Box id={contentId} hidden={!open}>
        {open && (
          <>
            {tasks.length > 0 && <ColumnNames />}
            <Box sx={{ borderTop: 1, borderColor: "divider" }}>
              {toolbar}
              <SortableContext items={tasks.map((task) => rowId(task.id))} strategy={verticalListSortingStrategy}>
                {/* the last row has no line of its own, and some room above the card's round corners */}
                <Box ref={setNodeRef} sx={{ minHeight: 40, pb: tasks.length > 0 ? 1 : 0, "& > :last-child > .backlog-row": { borderBottom: 0 } }}>
                  {tasks.length === 0 ? (
                    <Box sx={{ p: 1.5 }}>
                      <Box
                        sx={{
                          minHeight: 64,
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "center",
                          columnGap: 1.5,
                          rowGap: 1,
                          px: 2,
                          py: 1,
                          textAlign: "center",
                          border: "1px dashed",
                          borderColor: highlight ? "primary.main" : "divider",
                          borderRadius: 2,
                          transition: hoverTransition("border-color"),
                        }}
                      >
                        <Typography variant="body2" color="text.secondary">
                          {emptyText}
                        </Typography>
                        {emptyAction}
                      </Box>
                    </Box>
                  ) : (
                    children
                  )}
                </Box>
              </SortableContext>
            </Box>
          </>
        )}
      </Box>
    </Paper>
  );
};

export default TaskList;
