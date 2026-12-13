import { useState } from "react";
import { AvatarGroup, Box, Button, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import UserAvatar from "../general/UserAvatar";
import SprintProgress, { Meter } from "../tasks/SprintProgress";
import { SPRINT_STATUS } from "../../constants/tasks";
import { daysLeft, daysLeftText } from "../../utils/board";
import { formatDateRange } from "../../utils/format";
import { countUnestimated } from "../../utils/sprint";
import { formatEstimate, sumEstimates } from "../../utils/task";
import { memberLabel } from "../../utils/people";
import { hoverTransition, pressable } from "../../theme/motion";
import { GUTTER, fromMediumSx } from "./rowLayout";

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const numbersSx = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

// the arrow in the gutter that folds the card down to its heading (`fold` from TaskList)
const FoldButton = ({ title, fold }) => (
  <IconButton
    size="small"
    aria-label={`${title} tasks`}
    aria-expanded={fold.open}
    aria-controls={fold.contentId}
    onClick={fold.onToggle}
    sx={{ width: 28, height: 28, p: 0, ...pressable(0.92) }}
  >
    <ExpandMoreRoundedIcon
      fontSize="small"
      sx={{ transform: fold.open ? "none" : "rotate(-90deg)", transition: hoverTransition("transform") }}
    />
  </IconButton>
);

// a sprint's state as a small dot and its word, in the state's color
const StateMark = ({ status }) => (
  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: status.tone }}>
    <Box aria-hidden sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "currentColor" }} />
    <Typography variant="body2" sx={{ color: "inherit", fontWeight: 500 }}>
      {status.label}
    </Typography>
  </Box>
);

// small gray facts with dots between them, where { text, warn, hint } is an amber one with a tooltip. Each fact brings
// the dot before it; the first one's, and any at the start of a new line, is cut off at the edge
const Facts = ({ facts, variant }) => (
  <Box sx={{ overflow: "hidden" }}>
    <Typography
      variant={variant}
      component="div"
      sx={{ ml: -2, display: "flex", flexWrap: "wrap", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
    >
      {facts.map((fact) => {
        const { text, warn, hint = "" } = typeof fact === "string" ? { text: fact } : fact;
        return (
          <Box key={text} sx={{ display: "flex" }}>
            <Box component="span" aria-hidden sx={{ width: 16, textAlign: "center", color: "text.disabled" }}>
              ·
            </Box>
            <Tooltip title={hint}>
              <Box component="span" sx={{ color: warn ? "warning.main" : "inherit" }}>
                {text}
              </Box>
            </Tooltip>
          </Box>
        );
      })}
    </Typography>
  </Box>
);

// The heading of a card on the Backlog tab (a sprint, the backlog, the "no sprint yet" placeholder) as a title block:
// the fold arrow in the gutter and the name with its `state` beside it. On the right, on the name's line (under it when
// there's no room): `when` (a sprint's dates) over
// the quiet `meta` facts, or just the facts, then the `actions`; the ⋯ `menu` keeps the corner.
export const ListHeader = ({ title, state, when, meta = [], actions, menu, fold }) => (
  <Box sx={{ display: "flex", alignItems: "flex-start", pr: 1, pt: 1.75, pb: 2 }}>
    <Box sx={{ width: GUTTER, height: 32, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {fold && <FoldButton title={title} fold={fold} />}
    </Box>
    <Box
      sx={{
        flexGrow: 1,
        minWidth: 0,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        justifyContent: "space-between",
        columnGap: 4,
        rowGap: 1.5,
      }}
    >
      {/* the basis is how narrow the text gets before the right side goes under it */}
      <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, minHeight: 32 }}>
          {/* the one strong line of the card: between a section title and the project's name */}
          <Typography
            variant="h6"
            component="h3"
            sx={{ fontSize: 18, lineHeight: 1.3, letterSpacing: "-0.015em", overflowWrap: "anywhere" }}
          >
            {title}
          </Typography>
          {state}
        </Box>
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 3, rowGap: 1.5, minHeight: 32 }}>
        {when ? (
          // two lines in the height of the name's one, like the bar with its number next to it
          <Box sx={{ my: -0.25 }}>
            <Typography variant="body2" sx={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
              {when}
            </Typography>
            <Facts facts={meta} variant="caption" />
          </Box>
        ) : (
          <Facts facts={meta} variant="body2" />
        )}
        {actions}
      </Box>
    </Box>
    {/* without a menu, the right side still keeps off the card's edge */}
    <Box sx={{ height: 32, ml: menu ? 1.5 : 1, flexShrink: 0, display: "flex", alignItems: "center" }}>{menu}</Box>
  </Box>
);

// who has work in the sprint, by their tasks' order
const SprintPeople = ({ tasks }) => {
  const people = [...new Map(tasks.filter((task) => task.assignee).map((task) => [task.assignee.userId, task.assignee])).values()];
  if (people.length === 0) return null;

  return (
    <Tooltip title={people.map(memberLabel).join(", ")}>
      <AvatarGroup
        max={4}
        // a slight overlap: more would cover the initials at this size
        spacing={4}
        // a phone's heading is tall enough without them, and every row has its face
        sx={{ ...fromMediumSx, "& .MuiAvatar-root": { width: 24, height: 24, fontSize: 10, borderColor: "background.paper" } }}
      >
        {people.map((person) => (
          <UserAvatar key={person.userId} user={person} size={24} />
        ))}
      </AvatarGroup>
    </Tooltip>
  );
};

// The planned points against the sprint's capacity: "18 of 24 pts planned" over a bar, amber once over (the bar then
// stays full). Without a capacity only the total shows.
const CapacityMeter = ({ tasks, capacity = null }) => {
  const total = sumEstimates(tasks);

  if (capacity === null) {
    return (
      <Tooltip title="Story points planned">
        <Typography variant="body2" sx={{ ...numbersSx, color: "text.secondary" }}>
          {formatEstimate(total)} pts
        </Typography>
      </Tooltip>
    );
  }

  const over = total > capacity;
  const share = capacity > 0 ? Math.min(total / capacity, 1) : Number(total > 0);
  const text = `${formatEstimate(total)} / ${formatEstimate(capacity)} pts`;
  const hint = over ? `Over capacity by ${formatEstimate(total - capacity)} pts` : "Story points planned / capacity";

  return (
    <Tooltip title={hint}>
      <Box
        role="meter"
        aria-label="Story points planned against capacity"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={Math.min(total, capacity)}
        aria-valuetext={`${text}${over ? ", over capacity" : ""}`}
      >
        <Meter value={formatEstimate(total)} rest={`of ${formatEstimate(capacity)} pts planned`} warn={over}>
          <Box sx={{ height: 6, borderRadius: 999, bgcolor: "action.selected", overflow: "hidden" }}>
            {/* scaled, not resized, so a change of the total moves on the compositor */}
            <Box
              sx={{
                height: "100%",
                bgcolor: over ? "warning.main" : "primary.main",
                transform: `scaleX(${share})`,
                transformOrigin: "left",
                transition: hoverTransition("transform", "background-color"),
              }}
            />
          </Box>
        </Meter>
      </Box>
    </Tooltip>
  );
};

// A sprint's heading: name and state (its goal is on the Board, the Sprints tab and in Edit sprint); on the right its dates over the time left and size, with anything
// to watch (tasks without points, over capacity, past its end date) in amber, the people on it, how far it is (running)
// or its points against the capacity (planned) and, for planners, Start sprint and the ⋯ menu (Edit / Delete).
// `startBlocked` is true while another sprint is active (only one can run at a time).
const SprintHeader = ({ sprint, canPlan, startBlocked, onStart, onEdit, onDelete, fold }) => {
  const [anchor, setAnchor] = useState(null);
  const status = SPRINT_STATUS[sprint.status] ?? SPRINT_STATUS.PLANNED;
  const planned = sprint.status === "PLANNED";
  // from the tasks on screen rather than the response's unestimatedTaskIds, so it follows moves at once
  const unestimated = countUnestimated(sprint.tasks);
  const overBy = sprint.capacity == null ? 0 : sumEstimates(sprint.tasks) - sprint.capacity;

  const meta = [
    !planned && daysLeftText(sprint.endDate),
    !planned && daysLeft(sprint.endDate) === 0 && { text: "Past end date", warn: true },
    plural(sprint.tasks.length, "task"),
    // a soft warning like over capacity: the total leaves these out, so it may look smaller than the work
    unestimated > 0 && {
      text: `${unestimated} not estimated`,
      warn: true,
      hint: `${plural(unestimated, "task")} without story points, not counted in the total`,
    },
    // a running sprint's bar shows progress, so going over its capacity is said in words
    !planned && overBy > 0 && { text: `${formatEstimate(overBy)} pts over capacity`, warn: true },
  ].filter(Boolean);

  const pick = (action) => {
    setAnchor(null);
    action();
  };

  return (
    <ListHeader
      fold={fold}
      title={sprint.name}
      state={<StateMark status={status} />}
      when={formatDateRange(sprint.startDate, sprint.endDate) || "No dates yet"}
      meta={meta}
      actions={
        <>
          <SprintPeople tasks={sprint.tasks} />
          {planned ? <CapacityMeter tasks={sprint.tasks} capacity={sprint.capacity} /> : <SprintProgress tasks={sprint.tasks} />}
          {canPlan && planned && (
            // outlined: the page's one blue button is the header's Create task
            <Tooltip title={startBlocked ? "Another sprint is already active" : ""}>
              <span>
                <Button size="small" variant="outlined" disabled={startBlocked} onClick={onStart}>
                  Start sprint
                </Button>
              </span>
            </Tooltip>
          )}
        </>
      }
      menu={
        canPlan && (
          <>
            <IconButton
              size="small"
              aria-label={`Actions for ${sprint.name}`}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchor)}
              onClick={(e) => setAnchor(e.currentTarget)}
              sx={{ width: 28, height: 28, p: 0 }}
            >
              <MoreHorizIcon fontSize="small" />
            </IconButton>
            <Menu
              anchorEl={anchor}
              open={Boolean(anchor)}
              onClose={() => setAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
              <MenuItem onClick={() => pick(onEdit)}>Edit sprint</MenuItem>
              {planned && (
                <MenuItem onClick={() => pick(onDelete)} sx={{ color: "error.main" }}>
                  Delete sprint
                </MenuItem>
              )}
            </Menu>
          </>
        )
      }
    />
  );
};

export default SprintHeader;
