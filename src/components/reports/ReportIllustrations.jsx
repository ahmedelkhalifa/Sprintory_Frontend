import { Box } from "@mui/material";
import { useTheme } from "@mui/material/styles";

// Schematic pictures for the Reports cards: no data, just the shape of each chart, drawn in the same colors as the
// real report (BurndownChart / VelocityChart), so the card shows what the report will look like. Decorative only:
// the card's title and text say what it is.

const VIEW = { width: 240, height: 120 };
const BASE = 112; // the x axis

// lower on a short screen, so the Reports tab's two rows of cards fit under the project's header without scrolling
const HEIGHT = "clamp(88px, calc(50vh - 296px), 150px)";

const Frame = ({ children }) => (
  <Box
    component="svg"
    viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
    preserveAspectRatio="none"
    aria-hidden="true"
    focusable="false"
    sx={{ display: "block", width: "100%", height: { xs: 120, sm: HEIGHT } }}
  >
    {children}
  </Box>
);

// A two-week sprint (days 0–11, the weekend on days 5–6), as % of the committed work left at the end of each day,
// drawn to show the shape clearly: a fast start well ahead of the ideal line, then work added on day 4 throws it far
// behind (flat over the weekend), and the second week burns it down to finish on the last day
const WORK_LEFT = [100, 78, 60, 52, 76, 76, 76, 72, 58, 34, 14, 0];
const WEEKEND = { from: 5, to: 7 };
// the ideal: down on working days only, flat over the weekend, to zero on the last day
const IDEAL = [[0, 100], [WEEKEND.from, 50], [WEEKEND.to, 50], [WORK_LEFT.length - 1, 0]];

const dayX = (day) => 8 + (day * (VIEW.width - 16)) / (WORK_LEFT.length - 1);
const leftY = (left) => 16 + (1 - left / 100) * (BASE - 22);
const points = (pairs) => pairs.map(([x, y]) => `${x},${y}`).join(" ");

// one point a day, joined straight from day to day like the full chart's actual line (no right-angle steps)
const actualPoints = points(WORK_LEFT.map((left, day) => [dayX(day), leftY(left)]));
const idealPoints = points(IDEAL.map(([day, left]) => [dayX(day), leftY(left)]));

// work left over the sprint's days: the ideal line (gray, dashed), the actual line day to day (blue), and the weekend
// band where nothing moves
export const BurndownIllustration = () => {
  const { palette } = useTheme();
  return (
    <Frame>
      <rect x={dayX(WEEKEND.from)} y="4" width={dayX(WEEKEND.to) - dayX(WEEKEND.from)} height={BASE - 4} fill={palette.action.hover} />
      <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
      <polyline vectorEffect="non-scaling-stroke" points={idealPoints} fill="none" stroke={palette.text.secondary} strokeWidth="2" strokeDasharray="6 4" />
      <polyline vectorEffect="non-scaling-stroke" points={actualPoints} fill="none" stroke={palette.primary.main} strokeWidth="2.5" strokeLinejoin="round" />
    </Frame>
  );
};

// points per sprint: committed (gray) beside completed (blue), and the average (amber, dashed) across them
const COMMITTED = [70, 62, 80, 74, 88, 78];
const COMPLETED = [64, 46, 78, 58, 86, 72];
const AVERAGE = COMPLETED.reduce((sum, value) => sum + value, 0) / COMPLETED.length;

export const VelocityIllustration = () => {
  const { palette } = useTheme();
  const bar = 13;
  const step = 38;
  return (
    <Frame>
      <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
      {COMMITTED.map((committed, i) => {
        const x = 12 + i * step;
        return (
          <g key={i}>
            <rect x={x} y={BASE - committed} width={bar} height={committed} rx="2" fill={palette.text.disabled} />
            <rect x={x + bar + 3} y={BASE - COMPLETED[i]} width={bar} height={COMPLETED[i]} rx="2" fill={palette.primary.main} />
          </g>
        );
      })}
      <line vectorEffect="non-scaling-stroke"
        x1="4"
        y1={BASE - AVERAGE}
        x2={VIEW.width - 4}
        y2={BASE - AVERAGE}
        stroke={palette.warning.main}
        strokeWidth="2"
        strokeDasharray="6 4"
      />
    </Frame>
  );
};

// hours logged per working day, as two stacked parts (two tasks): blue is the day's main task, gray the rest; nothing
// on the weekend (days 5-6). The shape of the Time report's by-day view
const LOGGED = [[34, 20], [46, 24], [28, 16], [52, 22], [40, 30], [0, 0], [0, 0], [44, 18], [36, 26], [50, 20]];

export const TimeIllustration = () => {
  const { palette } = useTheme();
  const bar = 15;
  const step = 22;
  return (
    <Frame>
      <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
      {LOGGED.map(([main, rest], i) => {
        if (!main) return null;
        const x = 10 + i * step;
        return (
          <g key={i}>
            <rect x={x} y={BASE - main} width={bar} height={main} fill={palette.primary.main} />
            <rect x={x} y={BASE - main - rest - 1} width={bar} height={rest} rx="2" fill={palette.text.disabled} />
          </g>
        );
      })}
    </Frame>
  );
};
// Project progress: status bars (done in green, in progress in blue, remaining in gray) and the weekly created vs completed bars
const TREND = [[48, 16], [34, 22], [62, 36], [30, 14]];

export const ProgressIllustration = () => {
    const { palette } = useTheme();
    return (
        <Frame>
            <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
            {/* stacked summary bar */}
            <rect x="12" y="16" width="216" height="12" rx="3" fill={palette.action.hover} />
            <rect x="12" y="16" width="96" height="12" rx="3" fill={palette.success.main} />
            <rect x="110" y="16" width="54" height="12" rx="2" fill={palette.info.main} />
            {/* breakdown rows */}
            <rect x="12" y="42" width="120" height="7" rx="2" fill={palette.action.hover} />
            <rect x="12" y="42" width="76" height="7" rx="2" fill={palette.success.main} />
            <rect x="12" y="56" width="120" height="7" rx="2" fill={palette.action.hover} />
            <rect x="12" y="56" width="44" height="7" rx="2" fill={palette.success.main} />
            <rect x="12" y="70" width="120" height="7" rx="2" fill={palette.action.hover} />
            <rect x="12" y="70" width="98" height="7" rx="2" fill={palette.success.main} />
            {/* created (gray) vs completed (green) a week, on the right */}
            {TREND.map(([created, completed], i) => {
                const x = 148 + i * 22;
                return (
                    <g key={i}>
                        <rect x={x} y={BASE - created} width="8" height={created} rx="2" fill={palette.text.disabled} />
                        <rect x={x + 10} y={BASE - completed} width="8" height={completed} rx="2" fill={palette.success.main} />
                    </g>
                );
            })}
        </Frame>
    );
};

// Sprint outcome: committed, added, completed and carried-over bars for a single sprint
const SPRINT_BARS = [
    { label: "committed", height: 78, tone: "text.disabled" },
    { label: "added", height: 26, tone: "info.main" },
    { label: "completed", height: 64, tone: "success.main" },
    { label: "carried", height: 22, tone: "warning.main" },
];

export const SprintIllustration = () => {
    const { palette } = useTheme();
    const colorOf = (path) => path.split(".").reduce((acc, key) => acc?.[key], palette);
    const bar = 28;
    const step = 50;
    return (
        <Frame>
            <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
            {SPRINT_BARS.map((item, i) => {
                const x = 26 + i * step;
                return (
                    <rect
                        key={item.label}
                        x={x}
                        y={BASE - item.height}
                        width={bar}
                        height={item.height}
                        rx="2"
                        fill={colorOf(item.tone)}
                    />
                );
            })}
        </Frame>
    );
};

// Workload history: weekly allocation grid across team members (normal green, near-full amber, overallocated red)
const WORKLOAD_CELLS = [
    ["success.main", "success.main", "warning.main", "error.main", "warning.main", "success.main"],
    ["success.main", "warning.main", "success.main", "success.main", "success.main", "action.hover"],
    ["action.hover", "success.main", "error.main", "error.main", "warning.main", "success.main"],
];

export const WorkloadHistoryIllustration = () => {
    const { palette } = useTheme();
    const colorOf = (path) => path.split(".").reduce((acc, key) => acc?.[key], palette);
    return (
        <Frame>
            <line vectorEffect="non-scaling-stroke" x1="0" y1={BASE} x2={VIEW.width} y2={BASE} stroke={palette.divider} strokeWidth="1" />
            {WORKLOAD_CELLS.map((row, r) =>
                row.map((tone, c) => (
                    <rect
                        key={`${r}-${c}`}
                        x={16 + c * 35}
                        y={20 + r * 28}
                        width="29"
                        height="18"
                        rx="2"
                        fill={colorOf(tone)}
                        fillOpacity={tone === "action.hover" ? 1 : 0.85}
                    />
                )),
            )}
        </Frame>
    );
};
