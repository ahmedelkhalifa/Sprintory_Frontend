import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { formatDate } from "../../utils/format";
import { workloadDay } from "../../utils/workload";

const TrendTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const bucket = payload[0]?.payload;
    if (!bucket) return null;
    const label =
        bucket.start === bucket.end
            ? formatDate(bucket.start)
            : `${formatDate(bucket.start)} – ${formatDate(bucket.end)}`;

    return (
        <Paper variant="outlined" sx={{ px: 1.5, py: 1, borderRadius: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                {label}
            </Typography>
            {payload.map((entry) => (
                <Typography key={entry.dataKey} variant="body2" sx={{ color: entry.color }}>
                    {entry.name}: {entry.value}
                </Typography>
            ))}
        </Paper>
    );
};

// Weekly created vs completed top-level tasks within the selected trend range (reports-docs.md §4.5).
const ProgressTrendChart = ({ trend = [] }) => {
    const { palette } = useTheme();
    const data = trend.map((item) => ({
        ...item,
        label: workloadDay(item.start),
    }));

    if (data.length === 0) {
        return (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
                No activity in this date range.
            </Typography>
        );
    }

    return (
        <Box sx={{ width: "100%", height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.divider} />
                    <XAxis
                        dataKey="label"
                        tick={{ fill: palette.text.secondary, fontSize: 12 }}
                        axisLine={{ stroke: palette.divider }}
                        tickLine={false}
                    />
                    <YAxis
                        allowDecimals={false}
                        tick={{ fill: palette.text.secondary, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip content={<TrendTooltip />} cursor={{ fill: palette.action.hover }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="created" name="Created" fill={palette.secondary.main} radius={[2, 2, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="completed" name="Completed" fill={palette.primary.main} radius={[2, 2, 0, 0]} maxBarSize={28} />
                </BarChart>
            </ResponsiveContainer>
        </Box>
    );
};

export default ProgressTrendChart;