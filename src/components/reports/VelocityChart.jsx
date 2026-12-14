import { useState } from "react";
import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Text, Tooltip, XAxis, YAxis } from "recharts";
import {
  averageLabel,
  closedText,
  completionRate,
  formatPoints,
  nameLayout,
  pointsText,
  velocityAxisMax,
  velocityRows,
} from "../../utils/velocity";

// one sprint's bars: its name, when it closed, both numbers and how much of the commitment was done
const SprintTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const rate = completionRate(row);
  const closed = closedText(row.completedAt);

  return (
    <Paper variant="outlined" sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
      <Typography variant="subtitle2">{row.name}</Typography>
      {closed && (
        <Typography variant="caption" color="text.secondary" component="p">
          {closed}
        </Typography>
      )}
      <Typography variant="body2">Committed: {pointsText(row.committed)}</Typography>
      <Typography variant="body2">
        Completed: {pointsText(row.completed)}
        {rate && ` (${rate})`}
      </Typography>
    </Paper>
  );
};

// a sprint's name under its bars, wrapped to the width it has ("…" when even that's too short: the tooltip and the
// table have all of it)
const NameTick = ({ x, y, payload, width, lines, fill, fontSize }) => (
  <Text x={x} y={y} width={width ?? undefined} maxLines={lines} textAnchor="middle" verticalAnchor="start" fill={fill} fontSize={fontSize}>
    {payload.value}
  </Text>
);

const Y_AXIS_WIDTH = 40;
const RIGHT_MARGIN = 16;
// the names' first line and each one after it
const NAME_HEIGHT = 30;
const NAME_LINE_HEIGHT = 13;

// a small key under the chart: Recharts' own legend can't show the average line next to the bars. The line itself
// carries no label, which would cover the bars of the latest sprints
const LegendItem = ({ color, label, line = false }) => (
  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
    <Box
      aria-hidden
      sx={
        line
          ? { width: 18, height: 0, borderTop: 2, borderTopStyle: "dashed", borderColor: color }
          : { width: 12, height: 12, borderRadius: 0.5, bgcolor: color }
      }
    />
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
  </Box>
);

// The velocity chart (PMP-165, burndown-docs §7.3): a pair of bars per completed sprint, Committed and Completed
// story points, oldest on the left, and a dashed line at the average the backend sends (the same number sprint
// planning uses for its capacity suggestion). Always story points. It only draws what it gets: the sprints, their
// order and the average all come from the backend. `sx` sizes the whole block; the bars take what the key leaves.
const VelocityChart = ({ velocity, sx }) => {
  const [chartWidth, setChartWidth] = useState(0);
  const { palette, typography } = useTheme();
  // the theme's caption size, like the burndown chart's axes
  const { fontSize } = typography.caption;
  const rows = velocityRows(velocity);
  const names = nameLayout(rows, chartWidth - Y_AXIS_WIDTH - RIGHT_MARGIN);
  const average = velocity.averageVelocity;
  const label = averageLabel(velocity);
  const axisProps = { stroke: palette.divider, tick: { fill: palette.text.secondary, fontSize } };
  const committedColor = palette.text.disabled;
  const completedColor = palette.primary.main;
  const averageColor = palette.warning.main;
  // a screen reader gets the numbers the bars show
  const description = rows
    .map((row) => `${row.name}: committed ${formatPoints(row.committed)}, completed ${formatPoints(row.completed)}`)
    .join("; ");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", ...sx }}>
      <Box
        role="img"
        aria-label={`Velocity chart. ${description}.${label ? ` ${label} points.` : ""}`}
        sx={{ flex: "1 1 0", minHeight: 0, minWidth: 0 }}
      >
        <ResponsiveContainer width="100%" height="100%" onResize={setChartWidth}>
          <BarChart data={rows} margin={{ top: 12, right: RIGHT_MARGIN, bottom: 0, left: 0 }} barGap={4} barCategoryGap="28%">
            <CartesianGrid stroke={palette.divider} vertical={false} />
            <XAxis
              {...axisProps}
              dataKey="name"
              interval={0}
              tickLine={false}
              height={NAME_HEIGHT + (names.lines - 1) * NAME_LINE_HEIGHT}
              tick={<NameTick width={names.width} lines={names.lines} fill={palette.text.secondary} fontSize={fontSize} />}
            />
            <YAxis
              {...axisProps}
              width={Y_AXIS_WIDTH}
              domain={[0, velocityAxisMax(rows, average)]}
              allowDecimals={false}
              label={{ value: "Story points", angle: -90, position: "insideLeft", fill: palette.text.secondary, fontSize, dy: 40 }}
            />
            <Tooltip content={<SprintTooltip />} cursor={{ fill: palette.action.hover }} />
            <Bar dataKey="committed" name="Committed" fill={committedColor} radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
            <Bar dataKey="completed" name="Completed" fill={completedColor} radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
            {average != null && (
              <ReferenceLine
                y={average}
                stroke={averageColor}
                strokeWidth={2}
                strokeDasharray="6 4"
                ifOverflow="extendDomain"
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 2.5, mt: 1 }}>
        <LegendItem color={committedColor} label="Committed" />
        <LegendItem color={completedColor} label="Completed" />
        {label && <LegendItem color={averageColor} label={label} line />}
      </Box>
    </Box>
  );
};

export default VelocityChart;
