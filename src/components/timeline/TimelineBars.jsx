import { memo } from "react";
import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { hoverTransition } from "../../theme/motion";
import { formatDate } from "../../utils/format";
import { BAR_INSET, NEW_TAB, ROW_HEIGHT } from "./timelineLayout";

// a bar narrower than this has no room for its title (the list on the left always has it)
const MIN_LABEL_WIDTH = 48;

const BAR_BASE = {
  position: "absolute",
  height: ROW_HEIGHT - 2 * BAR_INSET,
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  px: 0.875,
  border: 1,
  borderRadius: 1.5,
  // `clip`, not `hidden`: the title sticks to the list's edge while its bar runs under it
  overflow: "clip",
  whiteSpace: "nowrap",
  textDecoration: "none",
  typography: "caption",
  fontWeight: 500,
  transition: hoverTransition("border-color"),
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
};

// The fill follows the status circles: white for to do, blue for work in progress, a faint green for done. The tints
// lie on the paper color, so the lines and arrows behind a bar don't show through it
const barSx = (category, conflict) => (theme) => {
  const { palette } = theme;
  const look = (tone, fill, line, color) => ({
    background: `linear-gradient(${alpha(tone, fill)}, ${alpha(tone, fill)}), ${palette.background.paper}`,
    borderColor: alpha(tone, line),
    color,
    "&:hover": { borderColor: tone },
  });
  const looks = {
    TODO: {
      bgcolor: "background.paper",
      borderColor: palette.text.disabled,
      color: palette.text.primary,
      "&:hover": { borderColor: palette.text.secondary },
    },
    IN_PROGRESS: look(palette.info.main, 0.2, 0.65, palette.text.primary),
    DONE: look(palette.success.main, 0.1, 0.3, palette.text.secondary),
  };
  return {
    ...BAR_BASE,
    ...looks[category],
    // a conflict: a red outline (AC 17, 20); its warning icon is in the list, on the same row
    ...(conflict && {
      borderColor: palette.error.main,
      boxShadow: `inset 0 0 0 0.5px ${palette.error.main}`,
      "&:hover": { borderColor: palette.error.main, boxShadow: `inset 0 0 0 1px ${palette.error.main}` },
    }),
  };
};
const BAR_SX = Object.fromEntries(
  ["TODO", "IN_PROGRESS", "DONE"].flatMap((category) => [
    [category, barSx(category, false)],
    [`${category}!`, barSx(category, true)],
  ]),
);
const BAR_TEXT_SX = { position: "sticky", overflow: "hidden", textOverflow: "ellipsis" };

// a bar's text: the dates as people read them, and what is wrong with them
const barLabel = (task, conflicts) =>
  [`${task.key} ${task.title}, ${formatDate(task.startDate)} to ${formatDate(task.dueDate)}, ${task.statusName}`, ...conflicts].join(". ");

// one task's bar, from the start of its start day to the end of its due day, a link to its page
const Bar = ({ row, href, stickyLeft, onHover }) => {
  const { task, box, conflicts } = row;
  const width = Math.max(box.width, 4);
  const conflict = conflicts.length > 0;
  const show = (e) => onHover({ anchor: e.currentTarget, task, conflicts });
  return (
    <Box
      component="a"
      href={href}
      {...NEW_TAB}
      aria-label={barLabel(task, conflicts)}
      data-task-id={task.id}
      data-conflict={conflict || undefined}
      onMouseEnter={show}
      onFocus={show}
      onMouseLeave={() => onHover(null)}
      onBlur={() => onHover(null)}
      sx={BAR_SX[`${task.statusCategory}${conflict ? "!" : ""}`] ?? BAR_SX.TODO}
      style={{ top: row.top + BAR_INSET, left: box.left, width, ...(width < MIN_LABEL_WIDTH && { padding: 0 }) }}
    >
      {width >= MIN_LABEL_WIDTH && (
        <Box component="span" sx={BAR_TEXT_SX} style={{ left: stickyLeft }}>
          {task.title}
        </Box>
      )}
    </Box>
  );
};

// Every bar of the chart. Drawn again only when the layout changes, not on hover or scroll; each one only adds its
// position inline, so 500 rows stay light. `stickyLeft` is where the titles stop when their bar runs under the list
const TimelineBars = memo(({ rows, hrefFor, stickyLeft, onHover }) =>
  rows.map((row) => <Bar key={row.task.id} row={row} href={hrefFor(row.task.id)} stickyLeft={stickyLeft} onHover={onHover} />),
);

export default TimelineBars;
