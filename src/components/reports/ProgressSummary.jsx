import { useState } from "react";
import { Box, List, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import BlockIcon from "@mui/icons-material/Block";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import DonutChart, { Swatch } from "./DonutChart";
import SignalRow from "../health/SignalRow";
import { CARD_PX } from "../projects/overview/cardLayout";
import { completionBasisText, completionText, donePercent, progressStatusRows, unestimatedTasksText } from "../../utils/progressReport";

// the stages as on the status circles: solid green, blue, and what isn't started in a light gray
const STAGES = {
  DONE: { tone: "success.main" },
  IN_PROGRESS: { tone: "info.main" },
  TODO: { tone: "text.secondary", open: true },
};
const RISK_ICONS = { overdue: ScheduleOutlinedIcon, blocked: BlockIcon, conflicts: EventBusyOutlinedIcon };

const SIDE = "@container (min-width: 520px)";
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const TABLE_SX = {
  "& .MuiTableCell-root": { px: 1 },
  "& .MuiTableCell-root:first-of-type": { pl: 0 },
  "& .MuiTableCell-root:last-of-type": { pr: 0 },
  "& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root": { borderBottom: 0 },
};

// how much of the project is done: the ring in the report's own unit (points, or tasks while nothing is estimated) with
// the backend's percent in the middle, beside the same numbers as a table
const Completion = ({ summary }) => {
  const [active, setActive] = useState(null);
  const rows = progressStatusRows(summary);
  const unit = summary.percentBasis === "TASKS" ? "tasks" : "points";
  const total = rows.reduce((sum, row) => sum + row[unit], 0);
  const picked = rows.find((row) => row.key === active);
  const percent = completionText(summary);
  const basis = completionBasisText(summary);

  return (
    <Box sx={{ containerType: "inline-size", px: CARD_PX, py: 3, minWidth: 0 }}>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 3,
          [SIDE]: { flexDirection: "row", gap: 5 },
        }}
      >
        <DonutChart
          label={`${percent} complete, ${basis.toLowerCase()}`}
          size={216}
          thickness={26}
          activeKey={active}
          onActive={setActive}
          segments={rows.map((row) => ({
            key: row.key,
            label: row.label,
            value: row[unit],
            tone: STAGES[row.key].tone,
            // nothing of it is done, so the whole part is light
            ...(STAGES[row.key].open && { done: 0 }),
          }))}
        >
          <Typography component="p" sx={{ ...NUMBER_SX, fontSize: 36, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            {picked ? `${donePercent(picked[unit], total)}%` : percent}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {picked ? picked.label.toLowerCase() : "complete"}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {basis.toLowerCase()}
          </Typography>
        </DonutChart>

        <Box sx={{ flex: 1, minWidth: 0, width: "100%" }}>
          <Table size="small" aria-label="Tasks and points by status" sx={TABLE_SX} onMouseLeave={() => setActive(null)}>
            <TableHead>
              <TableRow>
                <TableCell>Status</TableCell>
                <TableCell align="right">Tasks</TableCell>
                <TableCell align="right">Points</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key} onMouseEnter={() => setActive(row.key)}>
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Swatch {...STAGES[row.key]} />
                      {row.label}
                    </Box>
                  </TableCell>
                  <TableCell align="right" sx={NUMBER_SX}>{row.tasks}</TableCell>
                  <TableCell align="right" sx={NUMBER_SX}>{row.points}</TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ "& .MuiTableCell-root": { fontWeight: 600 } }}>
                <TableCell>Total</TableCell>
                <TableCell align="right" sx={NUMBER_SX}>{summary.totalTasks ?? 0}</TableCell>
                <TableCell align="right" sx={NUMBER_SX}>{summary.totalPoints ?? 0}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
          {summary.unestimatedTasks > 0 && (
            <Typography variant="caption" component="p" sx={{ mt: 1, color: "text.secondary" }}>
              {unestimatedTasksText(summary.unestimatedTasks)}
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
};

// The Progress report's first panel: the completion, and the risks beside it behind a hairline (under it when the
// page is narrow), as the Overview's Status section shows them. `risks` come from progressRiskRows.
const ProgressSummary = ({ summary, risks, sx }) => (
  <Paper
    variant="outlined"
    sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 7fr) minmax(0, 5fr)" }, overflow: "hidden", ...sx }}
  >
    <Completion summary={summary} />
    {/* the color is set at lg too: a border set in a media query starts over in the text's color */}
    <Box
      component="section"
      aria-labelledby="progress-risks"
      sx={{ borderTop: { xs: 1, lg: 0 }, borderLeft: { lg: 1 }, borderColor: { xs: "divider", lg: "divider" } }}
    >
      <Typography id="progress-risks" variant="h6" component="h3" sx={{ px: CARD_PX, pt: 3, pb: 1 }}>
        Needs attention
      </Typography>
      <List disablePadding sx={{ pb: 1 }}>
        {risks.map((row, index) => (
          <SignalRow key={row.id} row={row} Icon={RISK_ICONS[row.id]} last={index === risks.length - 1} />
        ))}
      </List>
    </Box>
  </Paper>
);

export default ProgressSummary;
