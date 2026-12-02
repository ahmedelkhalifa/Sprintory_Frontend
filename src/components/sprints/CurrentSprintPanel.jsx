import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Divider, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import DayStrip from "./DayStrip";
import { SPRINT_STATUS } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { sprintProgress } from "../../utils/board";
import { sprintDays, sprintDaysText } from "../../utils/myWork";
import { projectTabPath } from "../../utils/project";
import { formatEstimate } from "../../utils/task";

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const points = (value) => `${formatEstimate(value)} ${Number(value) === 1 ? "point" : "points"}`;

// one fact under the sprint (a <dl> entry): a small label, the value (gray when there's none), an optional note
const Fact = ({ label, value, note, tone = "text.primary", noteTone = tone, muted = false }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography component="dt" variant="caption" color="text.secondary" sx={{ display: "block" }}>
      {label}
    </Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, mt: 0.25, fontWeight: 600, color: muted ? "text.secondary" : tone }}>
      {value}
    </Typography>
    {note && (
      <Typography component="dd" variant="caption" sx={{ m: 0, display: "block", color: noteTone }}>
        {note}
      </Typography>
    )}
  </Box>
);

// The Sprints tab's active sprint: name and status, the goal, its days as the day-strip, how much of it is done
// (live from the tasks on the board: by estimate, or by task count while nothing is estimated), and the numbers the
// backend keeps (committed at the start, in it now with the change since, capacity, tasks without points).
// Read-only: the sprint is completed or cancelled from the Board. `overdue` is the board's `activeSprint.overdue`.
const CurrentSprintPanel = ({ workspace, project, sprint, tasks, columns, overdue }) => {
  const days = sprintDays(sprint);
  const late = overdue || days?.overdue > 0;
  const dayText = late && !days?.overdue ? "Past end date" : sprintDaysText(days);

  const progress = sprintProgress(tasks, columns);
  const byEstimate = progress.totalEstimate > 0;
  const done = byEstimate ? progress.doneEstimate : progress.doneCount;
  const total = byEstimate ? progress.totalEstimate : progress.totalCount;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const doneText = byEstimate
    ? `${formatEstimate(done)} of ${points(total)} done`
    : `${done} of ${plural(total, "task")} done`;

  const committed = sprint.committedPoints;
  const now = Number(sprint.selectedPoints ?? 0);
  const grown = committed == null ? 0 : now - Number(committed);
  const unestimated = sprint.unestimatedTaskIds.length;

  return (
    <SectionCard
      header={
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, rowGap: 0.5, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
            {sprint.name}
          </Typography>
          <ToneChip label={SPRINT_STATUS.ACTIVE.label} tone={SPRINT_STATUS.ACTIVE.tone} tag />
          {late && <ToneChip label="Past end date" tone="warning.main" />}
        </Box>
      }
      toolbar={
        <Button
          component={RouterLink}
          to={projectTabPath(workspace, project, "board")}
          variant="outlined"
          size="small"
          endIcon={<ArrowForwardRoundedIcon />}
          sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}
        >
          Open board
        </Button>
      }
    >
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          Sprint Goal
        </Typography>
        <Typography variant="body1" sx={{ mt: 0.25, overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}>
          {sprint.goal || "No goal set."}
        </Typography>

        {/* time: the sprint's days, today outlined */}
        {days && (
          <Box sx={{ mt: 3 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, mb: 0.75 }}>
              <Typography variant="caption" color="text.secondary">
                {formatDate(sprint.startDate)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDate(sprint.endDate)}
              </Typography>
            </Box>
            <DayStrip days={days} label={dayText} height={10} />
            <Typography
              variant="body2"
              sx={{ mt: 0.75, fontWeight: 600, color: late ? "error.main" : "text.primary" }}
            >
              {dayText}
            </Typography>
          </Box>
        )}

        {/* work: what's done, live from the board */}
        <Box sx={{ mt: 2.5 }}>
          <Box aria-hidden="true" sx={{ height: 10, borderRadius: "1px", bgcolor: "action.selected", overflow: "hidden" }}>
            <Box sx={{ height: "100%", width: `${percent}%`, bgcolor: "success.main" }} />
          </Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, mt: 0.75 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {doneText}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
              {percent}%
            </Typography>
          </Box>
        </Box>
      </Box>

      <Divider />
      <Box
        component="dl"
        sx={{
          m: 0,
          px: { xs: 2, sm: 2.5 },
          py: 2,
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
          gap: 2,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <Fact label="Committed at the start" value={committed == null ? "Not recorded" : points(committed)} muted={committed == null} />
        <Fact
          label="In the sprint now"
          value={points(now)}
          // scope added after the start is worth a look; scope taken out isn't
          note={grown !== 0 ? `${grown > 0 ? "+" : "−"}${formatEstimate(Math.abs(grown))} since the start` : null}
          noteTone={grown > 0 ? "warning.main" : "text.secondary"}
        />
        <Fact
          label="Capacity"
          value={sprint.capacity == null ? "Not set" : points(sprint.capacity)}
          note={sprint.overCapacity ? "Over capacity" : null}
          tone={sprint.overCapacity ? "warning.main" : "text.primary"}
          muted={sprint.capacity == null}
        />
        <Fact
          label="Not estimated"
          value={unestimated === 0 ? "None" : plural(unestimated, "task")}
          tone={unestimated > 0 ? "warning.main" : "text.primary"}
        />
      </Box>
    </SectionCard>
  );
};

export default CurrentSprintPanel;
