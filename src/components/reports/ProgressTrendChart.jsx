import { Box, Paper, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "../../utils/format";
import { shortDay } from "../../utils/progressReport";

// the two series: created in neutral gray, completed in the done green (the same as the overall donut's Done)
const SERIES = [
    { key: "created", label: "Created", tone: "text.disabled" },
    { key: "completed", label: "Completed", tone: "success.main" },
];

// Recharts needs the color itself, not the theme path
const colorOf = (palette, tone) => tone.split(".").reduce((value, key) => value?.[key], palette);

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
                <Box key={entry.dataKey} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: 0.5, bgcolor: entry.color }} />
                    <Typography variant="body2">
                        {entry.name}: {entry.value}
                    </Typography>
                </Box>
            ))}
        </Paper>
    );
};

const Legend = () => (
    <Box component="ul" sx={{ display: "flex", gap: 2, m: 0, p: 0, listStyle: "none" }}>
        {SERIES.map((series) => (
            <Box component="li" key={series.key} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                <Box component="span" sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: series.tone }} />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {series.label}
                </Typography>
            </Box>
        ))}
    </Box>
);

// The Created vs completed card's content: title and legend, then the weekly bars of top-level tasks created and
// completed within the selected range (reports-docs.md §4.5).
const ProgressTrendChart = ({ trend = [] }) => {
    const { palette } = useTheme();
    const data = trend.map((item) => ({ ...item, label: shortDay(item.start) }));

    return (
        <>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 2 }}>
                <Typography variant="h6" component="h3">
                    Created vs completed per week
                </Typography>
                {data.length > 0 && <Legend />}
            </Box>
            {data.length === 0 ? (
                <Typography variant="body2" sx={{ color: "text.secondary", py: 3, textAlign: "center" }}>
                    No activity in this date range.
                </Typography>
            ) : (
                <Box sx={{ width: "100%", flex: 1, height: 240, minHeight: 240 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barGap={2}>
                            <CartesianGrid vertical={false} stroke={palette.divider} />
                            <XAxis
                                dataKey="label"
                                tick={{ fill: palette.text.secondary, fontSize: 11 }}
                                axisLine={{ stroke: palette.divider }}
                                tickLine={false}
                                interval="preserveStartEnd"
                                minTickGap={8}
                            />
                            <YAxis
                                allowDecimals={false}
                                tick={{ fill: palette.text.secondary, fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                                tickCount={3}
                            />
                            <Tooltip content={<TrendTooltip />} cursor={{ fill: palette.action.hover }} />
                            {SERIES.map((series) => (
                                <Bar
                                    key={series.key}
                                    dataKey={series.key}
                                    name={series.label}
                                    fill={colorOf(palette, series.tone)}
                                    radius={[2, 2, 0, 0]}
                                    maxBarSize={22}
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </Box>
            )}
        </>
    );
};

export default ProgressTrendChart;
