import { Box, Tooltip } from "@mui/material";

// a ring of segments in viewBox units (100 × 100), drawn clockwise from 12 o'clock
const RING = 9; // the ring's thickness
const RADIUS = 50 - RING / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 1.6; // the surface gap between two segments (about 2px at the drawn sizes)

// A donut of `segments` ({ key, label, value, tone }; tone is a theme color such as "success.main") with `children`
// in its hole. Each segment has its own tooltip; `label` names the whole chart for screen readers, and the legend
// beside it carries the numbers, so a color is never the only way to tell the parts apart.
const DonutChart = ({ segments, label, size = { xs: 112, sm: 128 }, children }) => {
    const shown = segments.filter((segment) => segment.value > 0);
    const total = shown.reduce((sum, segment) => sum + segment.value, 0);
    const gap = shown.length > 1 ? GAP : 0;

    // each arc starts where the ones before it end
    const arcs = shown.reduce((list, segment) => {
        const start = list.length ? list[list.length - 1].end : 0;
        const end = start + (segment.value / total) * CIRCUMFERENCE;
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
                    <Box component="circle" cx="50" cy="50" r={RADIUS} fill="none" stroke="currentColor" strokeWidth={RING} sx={{ color: "divider" }} />
                )}
                {arcs.map((arc) => (
                    <Tooltip key={arc.key} title={`${arc.label}: ${arc.value}`} followCursor>
                        <Box
                            component="circle"
                            cx="50"
                            cy="50"
                            r={RADIUS}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={RING}
                            strokeDasharray={`${arc.length} ${CIRCUMFERENCE}`}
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
