import { useState } from "react";
import { AvatarGroup, Box, Button, IconButton, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import ToneChip from "../general/ToneChip";
import UserAvatar from "../general/UserAvatar";
import StageBar from "../tasks/StageBar";
import { SPRINT_STATUS, TASK_STAGES } from "../../constants/tasks";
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

// The heading of a card on the Backlog tab (a sprint, the backlog, the "no sprint yet" placeholder): the fold arrow
// in the gutter, the name, an optional state `tag`, a gray `meta` line beside it and a `note` under it (a sprint's
// goal); `actions` on the right, on the name's line (under it all when there's no room), and the ⋯ `menu`, which
// keeps the corner
export const ListHeader = ({ title, tag, meta, note, actions, menu, fold }) => (
  <Box sx={{ display: "flex", alignItems: "flex-start", pr: 1, py: 1.25 }}>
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
        columnGap: 3,
        rowGap: 0.5,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5, minHeight: 32 }}>
          <Typography variant="h6" component="h3" sx={{ letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {tag}
          {meta && (
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
              {meta}
            </Typography>
          )}
        </Box>
        {note && (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
            {note}
          </Typography>
        )}
      </Box>
      {actions && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5, minHeight: 32 }}>{actions}</Box>
      )}
    </Box>
    {menu && <Box sx={{ height: 32, ml: 1, flexShrink: 0, display: "flex", alignItems: "center" }}>{menu}</Box>}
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
      <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1.25 }}>
        <Box sx={{ width: 128 }}>
          <StageBar board={work} />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={numbersSx}>
          <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
            {formatEstimate(work.DONE)}
          </Box>{" "}
          of {formatEstimate(work.total)} {unit} done
        </Typography>
      </Box>
    </Tooltip>
  );
};

// The planned points against the sprint's capacity: a thin bar and "18 / 24 pts", amber once over (the bar then
// stays full). Without a capacity only the total shows.
const CapacityMeter = ({ tasks, capacity = null }) => {
  const total = sumEstimates(tasks);

  if (capacity === null) {
    return (
      <Tooltip title="Story points planned">
        <Typography variant="body2" color="text.secondary" sx={numbersSx}>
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
        sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
      >
        <Box sx={{ width: 72, height: 4, borderRadius: "2px", bgcolor: "action.selected", overflow: "hidden" }}>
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
        <Typography variant="body2" sx={{ ...numbersSx, color: over ? "warning.main" : "text.secondary" }}>
          {text}
        </Typography>
      </Box>
    </Tooltip>
  );
};

// A sprint's heading: name, status, dates and size, the goal under it; on the right the tasks without points, the
// people on it, how far it is (running) or its points against the capacity (planned) and, for planners, Start sprint
// and the ⋯ menu (Edit / Delete).
// `startBlocked` is true while another sprint is active (only one can run at a time).
const SprintHeader = ({ sprint, canPlan, startBlocked, onStart, onEdit, onDelete, fold }) => {
  const [anchor, setAnchor] = useState(null);
  const status = SPRINT_STATUS[sprint.status] ?? SPRINT_STATUS.PLANNED;
  const planned = sprint.status === "PLANNED";
  // from the tasks on screen rather than the response's unestimatedTaskIds, so it follows moves at once
  const unestimated = countUnestimated(sprint.tasks);
  const overBy = sprint.capacity == null ? 0 : sumEstimates(sprint.tasks) - sprint.capacity;

  const pick = (action) => {
    setAnchor(null);
    action();
  };

  return (
    <ListHeader
      fold={fold}
      title={sprint.name}
      tag={<ToneChip label={status.label} tone={status.tone} tag />}
      meta={`${formatDateRange(sprint.startDate, sprint.endDate) || "No dates yet"} · ${plural(sprint.tasks.length, "task")}`}
      note={sprint.goal}
      actions={
        <>
          {/* a soft warning like over capacity: the total leaves these out, so it may look smaller than the work */}
          {unestimated > 0 && (
            <Tooltip title={`${plural(unestimated, "task")} without story points, not counted in the total`}>
              <Typography variant="body2" sx={{ color: "warning.main", whiteSpace: "nowrap" }}>
                {unestimated} not estimated
              </Typography>
            </Tooltip>
          )}
          {/* the running sprint's bar shows progress, so going over its capacity is said in words */}
          {!planned && overBy > 0 && (
            <Typography variant="body2" sx={{ ...numbersSx, color: "warning.main" }}>
              {formatEstimate(overBy)} pts over capacity
            </Typography>
          )}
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
