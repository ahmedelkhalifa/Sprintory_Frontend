import { Box, Typography } from "@mui/material";
import { OPEN_OPACITY } from "./DonutChart";
import { hoverTransition } from "../../theme/motion";
import { PILL_RADIUS } from "../../theme/layout";
import { breakdownBars, donePercent } from "../../utils/progressReport";

const BAR_HEIGHT = 10;
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", textAlign: "right" };

// the card follows its own width: the points only where they fit, and the names get more room on a wide card
const WIDE = "@container (min-width: 480px)";
const columnsSx = {
  display: "grid",
  alignItems: "center",
  columnGap: 1.5,
  gridTemplateColumns: "minmax(0, 6.5rem) minmax(48px, 1fr) 52px 40px",
  [WIDE]: { gridTemplateColumns: "minmax(0, 9rem) minmax(64px, 1fr) 52px 60px 40px" },
};
const pointsSx = { display: "none", [WIDE]: { display: "block" } };

const HeadCell = ({ children, sx }) => (
  <Typography role="columnheader" variant="caption" sx={{ color: "text.secondary", ...sx }}>
    {children}
  </Typography>
);

// One value's bar: as long as its tasks on the card's scale, solid as far as they're done and a light tint of the
// same color for the rest, like its part of the ring in the donut view
const Bar = ({ row }) => (
  <Box aria-hidden="true" sx={{ height: BAR_HEIGHT, display: "flex", alignItems: "center" }}>
    <Box
      sx={{
        position: "relative",
        width: `${row.widthPercent}%`,
        minWidth: row.totalTasks > 0 ? BAR_HEIGHT : 0,
        height: "100%",
        borderRadius: PILL_RADIUS,
        overflow: "hidden",
        color: row.tone,
      }}
    >
      <Box sx={{ position: "absolute", inset: 0, bgcolor: "currentColor", opacity: OPEN_OPACITY }} />
      <Box sx={{ position: "absolute", inset: 0, right: "auto", width: `${row.donePercent}%`, bgcolor: "currentColor" }} />
    </Box>
  </Box>
);

// By type / By priority / By assignee as bars (the report's "Bars" view): one row per value with its name, its bar,
// its tasks, points and done percent, so the chart and the table are one list. Pointing at a row fades the others,
// as in the donut view. `rows` are BreakdownCard's, all of them so the scale is the whole card's; only the first
// `count` show (a long list folds).
const BreakdownBars = ({ title, column, rows, count = rows.length, activeKey, onActive }) => (
  <Box role="table" aria-label={`Tasks done ${title.toLowerCase()}`} onMouseLeave={() => onActive(null)} sx={{ width: "100%" }}>
    <Box role="row" sx={{ ...columnsSx, pb: 0.75, borderBottom: 1, borderColor: "divider" }}>
      <HeadCell>{column}</HeadCell>
      <HeadCell>
        <Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
          Progress
        </Box>
      </HeadCell>
      <HeadCell sx={NUMBER_SX}>Tasks</HeadCell>
      <HeadCell sx={{ ...NUMBER_SX, ...pointsSx }}>Points</HeadCell>
      <HeadCell sx={NUMBER_SX}>Done</HeadCell>
    </Box>
    {breakdownBars(rows).slice(0, count).map((row) => (
      <Box
        key={row.key}
        role="row"
        onMouseEnter={() => onActive(row.key)}
        sx={{
          ...columnsSx,
          minHeight: 36,
          "& + &": { borderTop: 1, borderColor: "divider" },
          typography: "body2",
          opacity: activeKey === null || activeKey === row.key ? 1 : 0.45,
          transition: hoverTransition("opacity"),
        }}
      >
        <Typography
          role="cell"
          variant="body2"
          noWrap
          title={row.label}
          sx={{ color: row.muted ? "text.secondary" : "text.primary" }}
        >
          {row.label}
        </Typography>
        <Box role="cell">
          <Bar row={row} />
        </Box>
        <Box role="cell" sx={{ ...NUMBER_SX, color: "text.secondary" }}>
          {row.doneTasks} / {row.totalTasks}
        </Box>
        <Box role="cell" sx={{ ...NUMBER_SX, ...pointsSx, color: "text.secondary" }}>
          {row.donePoints ?? 0} / {row.totalPoints ?? 0}
        </Box>
        <Box role="cell" sx={{ ...NUMBER_SX, fontWeight: 600 }}>
          {donePercent(row.doneTasks, row.totalTasks)}%
        </Box>
      </Box>
    ))}
  </Box>
);

export default BreakdownBars;
