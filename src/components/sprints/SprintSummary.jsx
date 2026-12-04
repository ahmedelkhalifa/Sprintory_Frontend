import { Box, Divider, Typography } from "@mui/material";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import SprintFact from "./SprintFact";
import { SPRINT_STATUS } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { goalAchievedLabel, goalAchievedTone, isSprintEnded } from "../../utils/sprint";
import { formatEstimate } from "../../utils/task";

const points = (value) => `${formatEstimate(value)} ${Number(value) === 1 ? "point" : "points"}`;
const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

// A sprint page's header card, from a SprintResponse (PMP-41, sprints-docs §2): name and status, planned dates and
// when it ended, the goal, how much got done (a bar of done against done + carried over, the frozen points), and the
// numbers in a row: committed at the start, completed, carried over, and the goal answer (or that a cancel doesn't
// count toward velocity). The goal note or cancel reason and the done tasks are separate cards on the page.
// `action` is a control for its top right corner (the retro button).
const SprintSummary = ({ sprint, action }) => {
  const status = SPRINT_STATUS[sprint.status] ?? SPRINT_STATUS.PLANNED;
  const ended = isSprintEnded(sprint);
  const cancelled = sprint.status === "CANCELLED";
  // after the end a sprint's taskIds are its done items; the unfinished ones moved on
  const doneItems = sprint.taskIds?.length ?? 0;
  // an imported sprint may not have its outcome (Jira gives none)
  const unknownOutcome = sprint.completedPoints == null && sprint.unfinishedPoints == null;
  const done = Number(sprint.completedPoints ?? 0);
  const total = done + Number(sprint.unfinishedPoints ?? 0);
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const goalAnswer = goalAchievedLabel(sprint.goalAchieved);

  return (
    <SectionCard
      header={
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, rowGap: 0.5 }}>
            <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
              {sprint.name}
            </Typography>
            <ToneChip label={status.label} tone={status.tone} tag />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {sprint.startDate && sprint.endDate
              ? `Planned ${formatDate(sprint.startDate)} – ${formatDate(sprint.endDate)}`
              : "No dates yet"}
            {sprint.completedAt && ` · ${cancelled ? "cancelled" : "completed"} on ${formatDate(sprint.completedAt)}`}
          </Typography>
        </Box>
      }
      toolbar={action && <Box sx={{ alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}>{action}</Box>}
    >
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2.5 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          Sprint Goal
        </Typography>
        <Typography
          variant="body1"
          sx={{ mt: 0.25, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}
        >
          {sprint.goal || "No goal set."}
        </Typography>

        {!ended && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            This sprint hasn't ended yet. Its result shows here once it's completed or cancelled.
          </Typography>
        )}
        {ended && unknownOutcome && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Historical sprint outcomes were not available in the source data.
          </Typography>
        )}
        {/* the share of the sprint's work that got done, by the points frozen at the end */}
        {ended && !unknownOutcome && total > 0 && (
          <Box sx={{ mt: 2.5 }}>
            <Box aria-hidden="true" sx={{ height: 10, borderRadius: "1px", bgcolor: "action.selected", overflow: "hidden" }}>
              <Box sx={{ height: "100%", width: `${percent}%`, bgcolor: "success.main" }} />
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, mt: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {formatEstimate(done)} of {points(total)} done
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {percent}%
              </Typography>
            </Box>
          </Box>
        )}
      </Box>

      {ended && (
        <>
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
            <SprintFact
              label="Committed at the start"
              value={sprint.committedPoints == null ? "Not recorded" : points(sprint.committedPoints)}
              muted={sprint.committedPoints == null}
            />
            <SprintFact
              label="Completed"
              value={sprint.completedPoints == null ? "Not recorded" : points(sprint.completedPoints)}
              note={plural(doneItems, "task")}
              noteTone="text.secondary"
              tone="success.main"
              muted={sprint.completedPoints == null}
            />
            <SprintFact
              label="Carried over"
              value={sprint.unfinishedPoints == null ? "Not recorded" : points(sprint.unfinishedPoints)}
              tone={sprint.unfinishedPoints > 0 ? "warning.main" : "text.primary"}
              muted={sprint.unfinishedPoints == null}
            />
            {cancelled ? (
              <SprintFact label="Velocity" value="Not counted" note="A cancelled sprint doesn't count" noteTone="text.secondary" muted />
            ) : (
              <SprintFact
                label="Goal achieved"
                value={goalAnswer || "Not recorded"}
                tone={goalAchievedTone(sprint.goalAchieved)}
                muted={!goalAnswer}
              />
            )}
          </Box>
        </>
      )}
    </SectionCard>
  );
};

export default SprintSummary;
