import { Box, Paper, Popper, Stack, Typography } from "@mui/material";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import StageIcon from "./StageIcon";
import { dayNumber } from "../../utils/schedule";
import { formatDate } from "../../utils/format";

const LINE_SX = { display: "flex", alignItems: "center", gap: 0.75 };

// the conflicts' messages, in red with a warning icon
const Conflicts = ({ messages }) =>
  messages.map((message) => (
    <Box key={message} sx={{ ...LINE_SX, alignItems: "flex-start", color: "error.main" }}>
      <WarningAmberRoundedIcon sx={{ fontSize: 16, mt: 0.125 }} />
      <Typography variant="caption">{message}</Typography>
    </Box>
  ));

// what a bar is about: key and title, dates and length, status, assignee, milestone, conflicts
const TaskDetails = ({ task, conflicts, milestone, columns }) => {
  const days = dayNumber(task.dueDate) - dayNumber(task.startDate) + 1;
  return (
    <Stack spacing={0.75}>
      <Typography variant="subtitle1">
        {task.key} {task.title}
      </Typography>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {formatDate(task.startDate)} – {formatDate(task.dueDate)} · {days} {days === 1 ? "day" : "days"}
      </Typography>
      <Box sx={LINE_SX}>
        <StageIcon task={task} columns={columns} />
        <Typography variant="caption">{task.statusName}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          · {task.assignee ?? "Unassigned"}
        </Typography>
      </Box>
      {milestone && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          Milestone: {milestone.name} ({formatDate(milestone.targetDate)})
        </Typography>
      )}
      <Conflicts messages={conflicts} />
      <Typography variant="caption" sx={{ color: "text.disabled" }}>
        Click to open it in a new tab
      </Typography>
    </Stack>
  );
};

// what a diamond is about: name, target date, conflicts; a click opens its page
const MilestoneDetails = ({ milestone, conflicts }) => (
  <Stack spacing={0.75}>
    <Typography variant="subtitle1">{milestone.name}</Typography>
    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      Milestone · {formatDate(milestone.targetDate)}
    </Typography>
    <Conflicts messages={conflicts} />
    <Typography variant="caption" sx={{ color: "text.disabled" }}>
      Click to open the milestone in a new tab
    </Typography>
  </Stack>
);

/**
 * The one hover card of the Timeline (instead of a tooltip per bar, which 500 rows would pay for): `hover` is
 * { anchor, task, conflicts } for a bar or { anchor, milestone, conflicts } for a diamond, or null. It doesn't take
 * the pointer, so moving along the bars never flickers. `columns` (the board's) fill the status circle.
 */
const TimelineHoverCard = ({ hover, milestones, columns }) => {
  const milestone = hover?.task?.milestoneId == null ? null : milestones.find((m) => m.id === hover.task.milestoneId);
  return (
    <Popper
      open={Boolean(hover)}
      anchorEl={hover?.anchor}
      placement="top-start"
      modifiers={[{ name: "offset", options: { offset: [0, 8] } }]}
      sx={{ zIndex: "tooltip", pointerEvents: "none" }}
    >
      {hover && (
        // floats over the chart, so it has a menu's shadow instead of a card's border
        <Paper elevation={8} sx={{ p: 1.5, maxWidth: 340, borderRadius: 2 }}>
          {hover.task ? (
            <TaskDetails task={hover.task} conflicts={hover.conflicts} milestone={milestone} columns={columns} />
          ) : (
            <MilestoneDetails milestone={hover.milestone} conflicts={hover.conflicts} />
          )}
        </Paper>
      )}
    </Popper>
  );
};

export default TimelineHoverCard;
