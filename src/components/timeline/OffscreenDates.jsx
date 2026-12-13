import { memo } from "react";
import { Box } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { PILL_RADIUS } from "../../theme/layout";
import { hoverTransition, pressable } from "../../theme/motion";
import { shortDates } from "../../utils/schedule";
import { ROW_HEIGHT } from "./timelineLayout";

// how far the button stays from the edge of the view
const EDGE = 8;

const ROW_SX = {
  position: "absolute",
  left: 0,
  right: 0,
  height: ROW_HEIGHT,
  display: "flex",
  alignItems: "center",
  pointerEvents: "none",
};
const BUTTON_SX = {
  position: "sticky",
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  height: 24,
  px: 1,
  border: 0,
  borderRadius: PILL_RADIUS,
  bgcolor: "background.paper",
  color: "text.secondary",
  fontFamily: "inherit",
  typography: "caption",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  cursor: "pointer",
  pointerEvents: "auto",
  ...pressable(0.96, hoverTransition("background-color", "color")),
  "&:hover": { color: "text.primary", bgcolor: "background.default" },
};
const ICON_SX = { fontSize: 14 };

// one row's dates; `row` and `side` stay the same while it is off-screen, so a scroll only draws the new ones
const RowDates = memo(({ row, side, listWidth, onShow }) => {
  const left = side === "left";
  const dates = shortDates(row.task);
  return (
    <Box sx={ROW_SX} style={{ top: row.top, justifyContent: left ? "flex-start" : "flex-end" }}>
      <Box
        component="button"
        type="button"
        tabIndex={-1}
        aria-label={`Show ${row.task.key} on the chart, ${dates}`}
        onClick={() => onShow(row)}
        sx={BUTTON_SX}
        style={left ? { left: listWidth + EDGE } : { right: EDGE }}
      >
        {left && <ArrowBackRoundedIcon sx={ICON_SX} />}
        {dates}
        {!left && <ArrowForwardRoundedIcon sx={ICON_SX} />}
      </Box>
    </Box>
  );
});

// Rows whose bar is outside the view say where it is ("← Nov 9 – 11"), at the edge it is behind, instead of an empty
// row; a click scrolls to it (`onShow(row)`). `rows` is [{ row, side }]. Out of the Tab order: the keyboard reaches
// the bar itself, which the browser then scrolls to
const OffscreenDates = memo(({ rows, listWidth, onShow }) =>
  rows.map(({ row, side }) => <RowDates key={row.task.id} row={row} side={side} listWidth={listWidth} onShow={onShow} />),
);

export default OffscreenDates;
