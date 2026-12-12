import { Box, Tooltip } from "@mui/material";

const GAP_PX = 2; // the surface gap between two segments

// A donut of `segments` ({ key, label, value, tone }; tone is a theme color such as "success.main") with `children`
// in its hole, `size` px wide with a `thickness` px ring, drawn clockwise from 12 o'clock. Each segment has its own
// tooltip; `label` names the whole chart for screen readers, and the legend beside it carries the numbers, so a
// color is never the only way to tell the parts apart.
const DonutChart = ({ segments, label, size = 88, thickness = 10, children }) => {
    // the drawing is in viewBox units (100 × 100), so the ring and the gap are converted from px
    const ring = (thickness / size) * 100;
    const radius = 50 - ring / 2;
    const circumference = 2 * Math.PI * radius;

    const shown = segments.filter((segment) => segment.value > 0);
    const total = shown.reduce((sum, segment) => sum + segment.value, 0);
    const gap = shown.length > 1 ? (GAP_PX / size) * 100 : 0;

    // each arc starts where the ones before it end
    const arcs = shown.reduce((list, segment) => {
        const start = list.length ? list[list.length - 1].end : 0;
        const end = start + (segment.value / total) * circumference;
        return [...list, { ...segment, start, end, length: Math.max(end - start - gap, 0.5) }];
    }, []);

    return (
        <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
            <Box
                component="svg"
                viewBox="0 0 100 100"
                role="img"
                aria-label={label}
                sx={{ display: "block", width: "100%", height: "100%", transform: "rotate(-90deg)" }}
            >
                {/* the empty ring: shows when there's nothing to draw */}
                {total === 0 && (
                    <Box component="circle" cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeWidth={ring} sx={{ color: "divider" }} />
                )}
                {arcs.map((arc) => (
                    <Tooltip key={arc.key} title={`${arc.label}: ${arc.value}`} followCursor>
                        <Box
                            component="circle"
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={ring}
                            strokeDasharray={`${arc.length} ${circumference}`}
                            strokeDashoffset={-arc.start}
                            sx={{ color: arc.tone }}
                        />
                    </Tooltip>
                ))}
            </Box>
            <Box
                sx={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    pointerEvents: "none",
                }}
            >
                {children}
            </Box>
        </Box>
    );
};

export default DonutChart;
