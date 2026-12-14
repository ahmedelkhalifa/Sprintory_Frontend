import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box, Paper, Typography, useMediaQuery } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import OffscreenDates from "./OffscreenDates";
import TimelineArrows from "./TimelineArrows";
import TimelineAxis from "./TimelineAxis";
import TimelineBars from "./TimelineBars";
import TimelineHoverCard from "./TimelineHoverCard";
import TimelineMilestones from "./TimelineMilestones";
import TimelineRowList from "./TimelineRowList";
import {
  axisTicks,
  dayNumber,
  firstRowInView,
  offscreenSide,
  openingLeft,
  timelineLayout,
  timelineRange,
  weekday,
  zoomOf,
} from "../../utils/schedule";
import { taskPath } from "../../utils/task";
import { milestonePath } from "../../utils/project";
import { formatDate } from "../../utils/format";
import { useFillViewport } from "../../hooks/useFillViewport";
import { prefersReducedMotion, reveal } from "../../theme/motion";
import { AXIS_HEIGHT, LIST_WIDTH, LIST_WIDTH_PHONE, MILESTONE_LANE, ROW_HEIGHT } from "./timelineLayout";

// rows above the one the chart opens on, so it doesn't look like the list starts there
const ROWS_ABOVE = 2;
// how far from the list a bar ends up when the chart scrolls to it
const BAR_MARGIN = 48;
// the off-screen dates are there for this much above and below the view, and move on in steps of it, so scrolling
// down a long list draws them once every few rows, not on every row
const STEP = 8 * ROW_HEIGHT;

// ----- shared styles: the lines and bands only add their position inline, so 500 rows stay light -----

// a hairline under every row; only as tall as the rows, so the room left under a short list doesn't look like empty rows
const ROW_LINES_SX = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  backgroundImage: (theme) =>
    `linear-gradient(to bottom, transparent ${ROW_HEIGHT - 1}px, ${theme.palette.divider} ${ROW_HEIGHT - 1}px)`,
  backgroundSize: `100% ${ROW_HEIGHT}px`,
};
const LINE_SX = { position: "absolute", top: 0, bottom: 0, width: "1px", bgcolor: "divider", opacity: 0.6 };
const WEEKEND_SX = { position: "absolute", top: 0, bottom: 0, bgcolor: (theme) => alpha(theme.palette.text.primary, 0.025) };
// under the bars (they come later), so it never cuts through a bar's text
const TODAY_SX = { position: "absolute", top: 0, bottom: 0, width: "2px", ml: "-1px", bgcolor: "primary.main", pointerEvents: "none" };
const TODAY_DOT_SX = { position: "absolute", bottom: -1, width: 8, height: 8, ml: "-4px", borderRadius: "50%", bgcolor: "primary.main" };
const BAND_SX = { position: "absolute", left: 0, right: 0, height: ROW_HEIGHT, pointerEvents: "none" };
const PICKED_SX = { ...BAND_SX, bgcolor: "action.selected" };
// a touch leaves a hover behind, so only where there is a real pointer
const HOVER_SX = { ...BAND_SX, bgcolor: "action.hover", "@media (hover: none)": { display: "none" } };
const milestoneLineSx = (conflict) => ({
  position: "absolute",
  top: 0,
  bottom: 0,
  borderLeft: "1px dashed",
  borderColor: conflict ? "error.main" : "text.disabled",
  opacity: 0.7,
  pointerEvents: "none",
});
const MILESTONE_LINE_SX = milestoneLineSx(false);
const MILESTONE_CONFLICT_LINE_SX = milestoneLineSx(true);

// The quiet grid under the bars: one line where each week (day and week zoom) or month begins, and a faint tint on
// the weekends in day zoom
const GridLines = memo(({ units, range, dayWidth, zoom }) =>
  units.map((unit) => {
    const left = (unit.start - range.start) * dayWidth;
    if (unit.weekend) return <Box key={unit.key} sx={WEEKEND_SX} style={{ left, width: unit.days * dayWidth }} />;
    if (zoom === "day" && weekday(unit.start) !== 0) return null;
    return <Box key={unit.key} sx={LINE_SX} style={{ left }} />;
  }),
);

/**
 * The Timeline's chart (PMP-48): one scroll area, always as tall as what's left of the screen (under a short list the
 * grid still runs down to the bottom), with the task list sticky on the left and the date header (with the milestones)
 * sticky on top. Each scheduled task is a row, in the response's order (start date, then id), with its bar placed by
 * timelineLayout; a row whose bar is outside the view shows its dates at that edge instead (OffscreenDates). Arrows
 * join blockers to the tasks they block, and conflicts are red. The Today line comes from the server's `today`. It
 * opens on the work of now: today in the middle (or the nearest bars, openingLeft), scrolled down to the first
 * unfinished task in view; the tab gives it a new `key` per sprint, so each opens this way. `ref` gets {
 * scrollToToday, scrollToRow(id) }. The day in the middle of the view stays there when the zoom changes. `columns`
 * (the board's) fill the status circles; `highlightId` marks a row (the conflict the user picked).
 */
const TimelineChart = ({ ref, workspace, project, schedule, zoom, members, columns, highlightId }) => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const listWidth = phone ? LIST_WIDTH_PHONE : LIST_WIDTH;
  const { dayWidth } = zoomOf(zoom);
  const [fillRef, height] = useFillViewport();

  const range = useMemo(() => timelineRange(schedule, zoom), [schedule, zoom]);
  const ticks = useMemo(() => axisTicks(range, zoom), [range, zoom]);
  const layout = useMemo(() => timelineLayout(schedule, range, { dayWidth, rowHeight: ROW_HEIGHT }), [schedule, range, dayWidth]);
  const people = useMemo(() => new Map(members.map((member) => [member.userId, member])), [members]);
  const hrefFor = useCallback((taskId) => taskPath(workspace, project, taskId), [workspace, project]);
  const milestoneHrefFor = useCallback((id) => milestonePath(workspace, project, id), [workspace, project]);
  const headerHeight = AXIS_HEIGHT + (layout.milestones.length > 0 ? MILESTONE_LANE : 0);
  const today = dayNumber(schedule.today);

  // a hover belongs to the layout it was made on: after a reload or a filter its bar may be gone
  const [hover, setHover] = useState(null);
  const showHover = useCallback((next) => setHover(next && { ...next, layout }), [layout]);
  const shownHover = hover?.layout === layout ? hover : null;

  // the row under the pointer, in the list and the chart at once
  const [hoverIndex, setHoverIndex] = useState(null);
  const pointRow = (e) => setHoverIndex(Math.floor((e.clientY - e.currentTarget.getBoundingClientRect().top) / ROW_HEIGHT));
  const rowHover = { onMouseMove: pointRow, onMouseLeave: () => setHoverIndex(null) };
  const picked = highlightId == null ? null : layout.byId.get(highlightId);
  const pointed = hoverIndex == null ? null : layout.rows[hoverIndex];
  const bands = (
    <>
      {picked && <Box sx={PICKED_SX} style={{ top: picked.top }} />}
      {pointed && <Box sx={HOVER_SX} style={{ top: pointed.top }} />}
    </>
  );

  const scrollRef = useRef(null);
  // the day in the middle of the view (a fraction), kept while scrolling so a zoom can put it back in the middle
  const centerDay = useRef(null);
  // the first view is set once; after that the list stays where the user left it
  const opened = useRef(false);

  // the rows near the view whose bar isn't in it, each with the side it is on; the same array while nothing changes
  const [offscreen, setOffscreen] = useState([]);
  const findOffscreen = useCallback(() => {
    const el = scrollRef.current;
    const view = { from: el.scrollLeft, to: el.scrollLeft + el.clientWidth - listWidth };
    const top = (Math.floor(el.scrollTop / STEP) - 1) * STEP;
    const bottom = top + el.clientHeight + 3 * STEP;
    const next = [];
    for (const row of layout.rows) {
      if (row.top < top || row.top >= bottom) continue;
      const side = offscreenSide(row, view);
      if (side) next.push({ row, side });
    }
    setOffscreen((shown) =>
      shown.length === next.length && shown.every(({ row, side }, i) => row === next[i].row && side === next[i].side) ? shown : next,
    );
  }, [layout, listWidth]);

  const onScroll = () => {
    const el = scrollRef.current;
    centerDay.current = range.start + (el.scrollLeft + (el.clientWidth - listWidth) / 2) / dayWidth;
    findOffscreen();
  };

  // a view starting at `left`, scrolled down to the first unfinished task in it (no `top` when no bar is in it, so the
  // list stays where it is)
  const viewFrom = useCallback(
    (left) => {
      const row = firstRowInView(layout.rows, { from: left, to: left + scrollRef.current.clientWidth - listWidth });
      return row ? { left, top: Math.max(0, row.top - ROWS_ABOVE * ROW_HEIGHT) } : { left };
    },
    [layout, listWidth],
  );

  // a new zoom or range: the same day goes back to the middle (today the first time)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const day = centerDay.current ?? today + 0.5;
    el.scrollLeft = Math.max(0, (day - range.start) * dayWidth - (el.clientWidth - listWidth) / 2);
  }, [range.start, dayWidth, listWidth, today]);

  // the first view, once the chart knows its height (before that there is nothing to scroll)
  useLayoutEffect(() => {
    if (height === null || opened.current) return;
    opened.current = true;
    const el = scrollRef.current;
    const width = el.clientWidth - listWidth;
    const { left, top = 0 } = viewFrom(openingLeft(layout.rows, layout.todayX, { width, margin: BAR_MARGIN }));
    el.scrollLeft = left;
    el.scrollTop = top;
    centerDay.current = range.start + (el.scrollLeft + width / 2) / dayWidth;
  }, [height, viewFrom, layout, listWidth, range.start, dayWidth]);

  // after every new layout, and whenever the chart changes size (the window, the sidebar): an observer also answers
  // once when it starts, before the new layout is painted
  useLayoutEffect(() => {
    const observer = new ResizeObserver(findOffscreen);
    observer.observe(scrollRef.current);
    return () => observer.disconnect();
  }, [findOffscreen, range.start, dayWidth]);

  const scrollTo = useCallback(
    (position) => scrollRef.current.scrollTo({ ...position, behavior: prefersReducedMotion() ? "auto" : "smooth" }),
    [],
  );
  const showBar = useCallback((row) => scrollTo({ left: Math.max(0, row.box.left - BAR_MARGIN) }), [scrollTo]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToToday: () => scrollTo(viewFrom(Math.max(0, layout.todayX - (scrollRef.current.clientWidth - listWidth) / 2))),
      // the row in the middle, its bar a little in from the left
      scrollToRow: (taskId) => {
        const row = layout.byId.get(taskId);
        if (!row) return;
        scrollTo({
          left: Math.max(0, row.box.left - BAR_MARGIN),
          top: Math.max(0, row.top - (scrollRef.current.clientHeight - headerHeight - ROW_HEIGHT) / 2),
        });
      },
    }),
    [layout, listWidth, headerHeight, viewFrom, scrollTo],
  );

  return (
    // measured on a box of its own: the card inside moves a little while it arrives
    <Box ref={fillRef}>
      <Paper
        elevation={0}
        sx={{ border: 1, borderColor: "divider", overflow: "hidden", boxSizing: "border-box", display: "flex", ...reveal(1) }}
        style={{ height: height ?? undefined }}
      >
        <Box ref={scrollRef} onScroll={onScroll} sx={{ flex: 1, minWidth: 0, overflow: "auto", position: "relative", scrollbarWidth: "thin" }}>
          <Box
            sx={{ display: "grid", minHeight: "100%" }}
            style={{
              gridTemplateColumns: `${listWidth}px ${layout.width}px`,
              gridTemplateRows: `${headerHeight}px 1fr`,
              width: listWidth + layout.width,
            }}
          >
            {/* the corner: stays put both ways */}
            <Box
              sx={{
                position: "sticky",
                top: 0,
                left: 0,
                zIndex: 4,
                boxSizing: "border-box",
                display: "flex",
                alignItems: "flex-end",
                px: 1.5,
                pb: 0.75,
                bgcolor: "background.paper",
                borderRight: 1,
                borderBottom: 1,
                borderColor: "divider",
              }}
              style={{ height: headerHeight }}
            >
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {layout.rows.length} {layout.rows.length === 1 ? "task" : "tasks"}
              </Typography>
            </Box>

            {/* the date header and the milestones: stay on top */}
            <Box
              sx={{
                position: "sticky",
                top: 0,
                zIndex: 3,
                boxSizing: "border-box",
                bgcolor: "background.paper",
                borderBottom: 1,
                borderColor: "divider",
              }}
              style={{ height: headerHeight }}
            >
              <TimelineAxis ticks={ticks} range={range} dayWidth={dayWidth} zoom={zoom} today={today} stickyLeft={listWidth + 8} />
              <TimelineMilestones milestones={layout.milestones} width={layout.width} hrefFor={milestoneHrefFor} onHover={showHover} />
              {/* day zoom circles today's number instead */}
              {zoom !== "day" && <Box sx={TODAY_DOT_SX} style={{ left: layout.todayX }} />}
            </Box>

            {/* the task list: stays on the left */}
            <Box {...rowHover} sx={{ position: "sticky", left: 0, zIndex: 2, bgcolor: "background.paper", borderRight: 1, borderColor: "divider" }}>
              {bands}
              <TimelineRowList rows={layout.rows} people={people} columns={columns} hrefFor={hrefFor} narrow={phone} />
            </Box>

            {/* the bars over the arrows and the lines */}
            <Box {...rowHover} sx={{ position: "relative" }}>
              <Box sx={ROW_LINES_SX} style={{ height: layout.height }} />
              <GridLines units={ticks.units} range={range} dayWidth={dayWidth} zoom={zoom} />
              {bands}
              {layout.milestones.map((milestone) => (
                <Box
                  key={milestone.id}
                  sx={milestone.conflicts.length ? MILESTONE_CONFLICT_LINE_SX : MILESTONE_LINE_SX}
                  style={{ left: milestone.x }}
                />
              ))}
              <Box sx={TODAY_SX} style={{ left: layout.todayX }} role="img" aria-label={`Today, ${formatDate(schedule.today)}`} />
              <TimelineArrows arrows={layout.arrows} width={layout.width} height={layout.height} />
              <TimelineBars rows={layout.rows} hrefFor={hrefFor} stickyLeft={listWidth + 8} onHover={showHover} />
              <OffscreenDates rows={offscreen} listWidth={listWidth} onShow={showBar} />
            </Box>
          </Box>
        </Box>
        <TimelineHoverCard hover={shownHover} milestones={schedule.milestones ?? []} columns={columns} />
      </Paper>
    </Box>
  );
};

export default TimelineChart;
