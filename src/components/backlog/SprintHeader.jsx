import { useState } from "react";
import { AvatarGroup, Box, Button, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import UserAvatar from "../general/UserAvatar";
import StageBar from "../tasks/StageBar";
import { SPRINT_STATUS, TASK_STAGES } from "../../constants/tasks";
import { daysLeft, daysLeftText } from "../../utils/board";
import { formatDateRange } from "../../utils/format";
import { countUnestimated, workByStage } from "../../utils/sprint";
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

// The heading of a card on the Backlog tab (a sprint, the backlog, the "no sprint yet" placeholder) as a title block:
// the fold arrow in the gutter, the name with its `state` beside it, a `note` in the text color (a sprint's goal),
// then the quiet `meta`: facts with dots between them, where { text, warn } is an amber one. `actions` are on the
// right, on the name's line (under it all when there's no room), and the ⋯ `menu` keeps the corner.
export const ListHeader = ({ title, state, meta = [], note, actions, menu, fold }) => (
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
        {note && (
          <Typography sx={{ mt: 0.25, maxWidth: "72ch", textWrap: "pretty", overflowWrap: "anywhere" }}>{note}</Typography>
        )}
        {meta.length > 0 && (
          // each fact brings the dot before it; the first one's, and any at the start of a new line, is cut off at the edge
          <Box sx={{ mt: note ? 0.75 : 0.25, overflow: "hidden" }}>
            <Typography
              variant="body2"
              component="div"
              sx={{ ml: -2, display: "flex", flexWrap: "wrap", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
            >
              {meta.map((fact) => {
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
        )}
      </Box>
      {actions && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2.5, rowGap: 1, minHeight: 32 }}>{actions}</Box>
      )}
    </Box>
    {menu && <Box sx={{ height: 32, ml: 1.5, flexShrink: 0, display: "flex", alignItems: "center" }}>{menu}</Box>}
  </Box>
);

// the number over its bar, the right side's one shape for a running and a planned sprint
const Meter = ({ value, rest, warn = false, children }) => (
  <Box sx={{ width: 176 }}>
    <Typography variant="body2" sx={{ ...numbersSx, mb: 0.75, color: warn ? "warning.main" : "text.secondary" }}>
      <Box component="span" sx={{ color: warn ? "inherit" : "text.primary", fontWeight: 600 }}>
        {value}
      </Box>{" "}
      {rest}
    </Typography>
    {children}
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

// how far the running sprint is: its work per stage as one bar (the Overview's) and "11 of 38 pts done", in tasks
// while nothing is estimated; the tooltip has every stage's share
const SprintProgress = ({ tasks }) => {
  const work = workByStage(tasks);
  if (work.total === 0) return null;
  const unit = work.byPoints ? "pts" : "tasks";
  const detail = Object.values(TASK_STAGES)
    .map((stage) => `${stage.label} ${formatEstimate(work[stage.value])}`)
    .join(" · ");

  return (
    <Tooltip title={`${detail} (${unit})`}>
      <Box>
        <Meter value={formatEstimate(work.DONE)} rest={`of ${formatEstimate(work.total)} ${unit} done`}>
          <StageBar board={work} progress />
        </Meter>
      </Box>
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

// A sprint's heading: name and state, the goal, then its dates, time left and size, with anything to watch (tasks
// without points, over capacity, past its end date) in amber; on the right the people on it, how far it is (running)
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
    formatDateRange(sprint.startDate, sprint.endDate) || "No dates yet",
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
      meta={meta}
      note={sprint.goal}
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
