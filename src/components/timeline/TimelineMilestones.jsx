import { memo } from "react";
import { Box, Typography } from "@mui/material";
import { hoverTransition } from "../../theme/motion";
import { formatDate } from "../../utils/format";
import { AXIS_HEIGHT, MILESTONE_LANE, NEW_TAB } from "./timelineLayout";

const DIAMOND_SIZE = 10;
// the room a name leaves before the next diamond, and the least it needs to be worth showing
const NAME_GAP = 16;
const MIN_NAME_ROOM = 48;

const markSx = (conflict) => ({
  position: "absolute",
  top: AXIS_HEIGHT,
  height: MILESTONE_LANE,
  ml: `${-DIAMOND_SIZE / 2}px`,
  display: "flex",
  alignItems: "center",
  gap: 1,
  color: conflict ? "error.main" : "text.primary",
  textDecoration: "none",
  transition: hoverTransition("opacity"),
  "&:hover": { opacity: 0.75 },
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2, borderRadius: 1 },
});
const MARK_SX = markSx(false);
const MARK_CONFLICT_SX = markSx(true);
const DIAMOND_SX = {
  width: DIAMOND_SIZE,
  height: DIAMOND_SIZE,
  flexShrink: 0,
  transform: "rotate(45deg)",
  borderRadius: "2px",
  bgcolor: "currentColor",
};
const NAME_SX = { fontWeight: 600 };

// The milestones under the date header: a diamond on each target day (AC 11) with its name, red when a task ends
// after it (AC 20). A name is cut where the next diamond begins and left out when there is no room. Each links to its
// milestone page (schedule-docs §4), in a new tab like the bars; hover and focus show its date and conflicts.
// `width` is the chart's, where the last name ends
const TimelineMilestones = memo(({ milestones, width, hrefFor, onHover }) => {
  const inOrder = [...milestones].sort((a, b) => a.x - b.x);
  return inOrder.map((milestone, index) => {
    const room = (inOrder[index + 1]?.x ?? width) - milestone.x - NAME_GAP;
    const named = room >= MIN_NAME_ROOM;
    const show = (e) => onHover({ anchor: e.currentTarget, milestone, conflicts: milestone.conflicts });
    return (
      <Box
        key={milestone.id}
        component="a"
        href={hrefFor(milestone.id)}
        {...NEW_TAB}
        data-milestone-id={milestone.id}
        aria-label={[`Milestone ${milestone.name}, ${formatDate(milestone.targetDate)}`, ...milestone.conflicts].join(". ")}
        onMouseEnter={show}
        onFocus={show}
        onMouseLeave={() => onHover(null)}
        onBlur={() => onHover(null)}
        sx={milestone.conflicts.length ? MARK_CONFLICT_SX : MARK_SX}
        style={{ left: milestone.x, maxWidth: named ? room : undefined }}
      >
        <Box sx={DIAMOND_SX} />
        {named && (
          <Typography variant="caption" noWrap sx={NAME_SX}>
            {milestone.name}
          </Typography>
        )}
      </Box>
    );
  });
});

export default TimelineMilestones;
