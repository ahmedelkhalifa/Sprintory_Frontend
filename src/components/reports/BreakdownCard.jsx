import { useState } from "react";
import { Box, Button, Paper, Typography } from "@mui/material";
import BreakdownBars from "./BreakdownBars";
import DonutChart, { Swatch } from "./DonutChart";
import { breakdownSegments, breakdownText, donePercent } from "../../utils/progressReport";

const DONUT = 176;
const ROWS_MAX = 8; // a long list folds, so its card isn't much taller than the ones beside it
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", textAlign: "right" };

// the card follows its own width: a narrow one puts the table under the donut, where the points fit too; a wider one
// puts them side by side, and a very wide one has room for the points there as well
const SIDE = "@container (min-width: 400px)";
const WIDE = "@container (min-width: 540px)";
const columnsSx = {
  display: "grid",
  alignItems: "center",
  columnGap: 2,
  gridTemplateColumns: "minmax(0, 1fr) 56px 64px 40px",
  [SIDE]: { gridTemplateColumns: "minmax(0, 1fr) 56px 40px" },
  [WIDE]: { gridTemplateColumns: "minmax(0, 1fr) 56px 64px 40px" },
};
const pointsSx = { [SIDE]: { display: "none" }, [WIDE]: { display: "block" } };

const HeadCell = ({ children, sx }) => (
  <Typography role="columnheader" variant="caption" sx={{ color: "text.secondary", ...sx }}>
    {children}
  </Typography>
);

// what solid and light mean, once per card
const Legend = () => (
  <Box aria-hidden="true" sx={{ display: "flex", gap: 1.5, color: "text.secondary", typography: "caption" }}>
    {[
      ["Done", false],
      ["Open", true],
    ].map(([label, open]) => (
      <Box key={label} component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
        <Swatch tone="text.secondary" open={open} />
        {label}
      </Box>
    ))}
  </Box>
);

// By type / By priority / By assignee: a ring with a part per value, as long as its tasks and solid as far as they're
// done, beside the same numbers as a table. Pointing at a part or at its row puts that value's tasks and points in the
// middle; otherwise the middle has every task of the report. `rows` are { key, label, tone, doneTasks, totalTasks,
// donePoints, totalPoints, muted }; `segments` overrides the ring's parts (By assignee folds some people into one).
// `chart` "bars" draws the same rows as bars instead (BreakdownBars), with the numbers on each row. `note` is a gray
// line under the title.
const BreakdownCard = ({ title, column, rows, segments = breakdownSegments(rows), done, total, chart = "donut", sx, note }) => {
  const [active, setActive] = useState(null);
  const [showAll, setShowAll] = useState(false);
  // one row too many isn't worth a button
  const folds = rows.length > ROWS_MAX + 1;
  const shown = folds && !showAll ? rows.slice(0, ROWS_MAX) : rows;
  const row = rows.find((item) => item.key === active);
  const part = segments.find((item) => item.key === active);
  // a person past the palette has no part of their own: their row points at "Others"
  const ringKey = row?.other ? "others" : active;
  const foldButton = folds && (
    <Button color="primary" size="small" onClick={() => setShowAll(!showAll)} sx={{ mt: 0.75, ml: -1 }}>
      {showAll ? "Show fewer" : `Show all ${rows.length}`}
    </Button>
  );

  return (
    <Paper variant="outlined" sx={{ p: 2.5, minWidth: 0, containerType: "inline-size", ...sx }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 2 }}>
        <Typography variant="h6" component="h3">
          {title}
        </Typography>
        {rows.length > 0 && <Legend />}
      </Box>
      {note && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>{note}</Typography>}
      {rows.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          No tasks
        </Typography>
      ) : chart === "bars" ? (
        <>
          <BreakdownBars title={title} column={column} rows={rows} count={shown.length} activeKey={active} onActive={setActive} />
          {foldButton}
        </>
      ) : (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 2.5,
            [SIDE]: { flexDirection: "row", gap: 3 },
          }}
        >
          <DonutChart
            label={`${title}: ${rows.map((item) => `${item.label}, ${breakdownText(item)}`).join("; ")}`}
            size={DONUT}
            segments={segments}
            activeKey={ringKey}
            onActive={setActive}
          >
            <Typography variant="h4" component="p" sx={{ ...NUMBER_SX, lineHeight: 1.2 }}>
              {row?.doneTasks ?? part?.done ?? done}
              <Box component="span" sx={{ color: "text.secondary", fontSize: 16, fontWeight: 500 }}>
                {" "}
                / {row?.totalTasks ?? part?.value ?? total}
              </Box>
            </Typography>
            <Typography variant="caption" noWrap sx={{ maxWidth: "100%", color: "text.secondary" }}>
              {row?.label ?? part?.label ?? "tasks done"}
            </Typography>
            {row && (
              <Typography variant="caption" sx={{ ...NUMBER_SX, color: "text.secondary" }}>
                {row.donePoints ?? 0} / {row.totalPoints ?? 0} pts
              </Typography>
            )}
          </DonutChart>

          <Box onMouseLeave={() => setActive(null)} sx={{ flex: 1, minWidth: 0, width: "100%" }}>
            <Box
              role="table"
              aria-label={`Tasks done ${title.toLowerCase()}`}
            >
              <Box role="row" sx={{ ...columnsSx, pb: 0.75, borderBottom: 1, borderColor: "divider" }}>
                <HeadCell>{column}</HeadCell>
                <HeadCell sx={NUMBER_SX}>Tasks</HeadCell>
                <HeadCell sx={{ ...NUMBER_SX, ...pointsSx }}>Points</HeadCell>
                <HeadCell sx={NUMBER_SX}>Done</HeadCell>
              </Box>
              {shown.map((item) => (
                <Box
                  key={item.key}
                  role="row"
                  onMouseEnter={() => setActive(item.key)}
                  sx={{
                    ...columnsSx,
                    minHeight: 32,
                    "& + &": { borderTop: 1, borderColor: "divider" },
                    typography: "body2",
                  }}
                >
                  <Box role="cell" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                    <Swatch tone={item.tone} />
                    <Typography variant="body2" noWrap title={item.label} sx={{ color: item.muted ? "text.secondary" : "text.primary" }}>
                      {item.label}
                    </Typography>
                  </Box>
                  <Box role="cell" sx={{ ...NUMBER_SX, color: "text.secondary" }}>
                    {item.doneTasks} / {item.totalTasks}
                  </Box>
                  <Box role="cell" sx={{ ...NUMBER_SX, ...pointsSx, color: "text.secondary" }}>
                    {item.donePoints ?? 0} / {item.totalPoints ?? 0}
                  </Box>
                  <Box role="cell" sx={{ ...NUMBER_SX, fontWeight: 600 }}>
                    {donePercent(item.doneTasks, item.totalTasks)}%
                  </Box>
                </Box>
              ))}
            </Box>
            {foldButton}
          </Box>
        </Box>
      )}
    </Paper>
  );
};

export default BreakdownCard;
