import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import ClampedContent from "../general/ClampedContent";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import { RETRO_STATUS } from "../../constants/retro";
import { formatDate } from "../../utils/format";
import { goalAchievedLabel, goalAchievedTone, sprintPath } from "../../utils/sprint";

const by = (person) => (person ? ` by ${person.name}` : "");

// about three lines of the 13px body text, then "Show the full note"
const NOTE_HEIGHT = 60;

// The top of a retro's page, the same card as the sprint's page: its title and status, one line on the sprint and the
// retro itself, and a recap of how the sprint ended (the goal beside the Scrum Master's answer and note, or why it was
// cancelled), so the team remembers what it's talking about. `actions` are its buttons, in the top right corner.
const RetroHeader = ({ retro, workspace, project, actions }) => {
  const { sprint } = retro;
  const status = RETRO_STATUS[retro.status] ?? RETRO_STATUS.OPEN;
  const cancelled = sprint.status === "CANCELLED";
  const answer = goalAchievedLabel(sprint.goalAchieved);
  const note = cancelled ? sprint.cancelReason : sprint.goalNote;

  return (
    <SectionCard
      header={
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.25, rowGap: 0.5 }}>
            <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
              {retro.title}
            </Typography>
            <ToneChip label={status.label} tone={status.tone} tag />
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
            <Link component={RouterLink} to={sprintPath(workspace, project, sprint.id)} underline="hover">
              {sprint.name}
            </Link>
            {sprint.startDate && sprint.endDate && ` · ${formatDate(sprint.startDate)} – ${formatDate(sprint.endDate)}`}
            {` · opened ${formatDate(retro.createdAt)}${by(retro.createdBy)}`}
            {retro.closedAt && ` · closed ${formatDate(retro.closedAt)}${by(retro.closedBy)}`}
          </Typography>
        </Box>
      }
      toolbar={
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, alignSelf: { xs: "flex-start", sm: "center" }, flexShrink: 0 }}>
          {actions}
        </Box>
      }
    >
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 2,
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
          columnGap: 4,
          rowGap: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
            Sprint Goal
          </Typography>
          <Typography
            variant="body2"
            sx={{ mt: 0.25, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}
          >
            {sprint.goal || "No goal set."}
          </Typography>
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="caption" color="text.secondary">
              {cancelled ? "Why the sprint was cancelled" : "Goal achieved"}
            </Typography>
            {!cancelled && answer && <ToneChip label={answer} tone={goalAchievedTone(sprint.goalAchieved)} tag />}
          </Box>
          <Box sx={{ mt: 0.25 }}>
            <ClampedContent maxHeight={NOTE_HEIGHT} moreLabel="Show the full note" lessLabel="Show less">
              <Typography
                variant="body2"
                sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: note ? "text.primary" : "text.secondary" }}
              >
                {note || (cancelled ? "No reason recorded." : answer ? "No note." : "Not recorded.")}
              </Typography>
            </ClampedContent>
          </Box>
        </Box>
      </Box>
    </SectionCard>
  );
};

export default RetroHeader;
