import { Box } from "@mui/material";
import { hoverTransition } from "../../theme/motion";

const GAP_PX = 2; // the surface gap between two parts
export const OPEN_OPACITY = 0.28; // the part of a color that is still open

// A donut of `segments` ({ key, label, value, done, tone }; tone is a theme color such as "success.main") with
// `children` in its hole, `size` px wide with a `thickness` px ring, drawn clockwise from 12 o'clock. A part's length is
// its `value`; with `done` only that much of it is solid and the rest is a light tint of the same color, so the ring
// shows how far each part is, not only how big. `activeKey` / `onActive(key | null)` tie the parts to the rows beside
// them: the part under the pointer stays, the others fade, and the caller puts its numbers in the hole. `label` names the
// whole chart for screen readers, and the table beside it carries the numbers, so a color never says it alone.
const DonutChart = ({ segments, label, size = 176, thickness = 22, activeKey = null, onActive, children }) => {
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
        const length = Math.max(end - start - gap, 0.5);
        const share = segment.done == null ? 1 : segment.done / segment.value;
        return [...list, { ...segment, start, end, length, solid: length * share }];
    }, []);

    const arcProps = { cx: 50, cy: 50, r: radius, fill: "none", stroke: "currentColor", strokeWidth: ring };

    return (
        <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
            <Box
                component="svg"
                viewBox="0 0 100 100"
                role="img"
                aria-label={label}
                onMouseLeave={onActive && (() => onActive(null))}
                sx={{ display: "block", width: "100%", height: "100%", transform: "rotate(-90deg)" }}
            >
                {/* the empty ring: shows when there's nothing to draw */}
                {total === 0 && <Box component="circle" {...arcProps} sx={{ color: "action.selected" }} />}
                {arcs.map((arc) => (
                    <Box
                        component="g"
                        key={arc.key}
                        onMouseEnter={onActive && (() => onActive(arc.key))}
                        sx={{
                            color: arc.tone,
                            opacity: activeKey === null || activeKey === arc.key ? 1 : 0.35,
                            transition: hoverTransition("opacity"),
                        }}
                    >
                        {arc.solid < arc.length && (
                            <circle
                                {...arcProps}
                                strokeOpacity={OPEN_OPACITY}
                                strokeDasharray={`${arc.length} ${circumference}`}
                                strokeDashoffset={-arc.start}
                            />
                        )}
                        {arc.solid > 0 && (
                            <circle {...arcProps} strokeDasharray={`${arc.solid} ${circumference}`} strokeDashoffset={-arc.start} />
                        )}
                    </Box>
                ))}
            </Box>
            <Box
                sx={{
                    position: "absolute",
                    inset: `${thickness + 6}px`,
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

// the small square that ties a row to its part of the ring; `open` is the light tint of what's still to do
export const Swatch = ({ tone, open = false }) => (
    <Box
        component="span"
        aria-hidden="true"
        sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: tone, opacity: open ? OPEN_OPACITY : 1, flexShrink: 0 }}
    />
);

export default DonutChart;
