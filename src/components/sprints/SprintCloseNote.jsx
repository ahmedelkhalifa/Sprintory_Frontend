import { Box, Typography } from "@mui/material";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import { goalAchievedLabel, goalAchievedTone } from "../../utils/sprint";

// What the team wrote when an ended sprint ended: for a close, the Scrum Master's goal answer and note; for a
// cancel, the reason. Kept as typed (pre-wrap). Only for a COMPLETED or CANCELLED sprint.
const SprintCloseNote = ({ sprint }) => {
  const cancelled = sprint.status === "CANCELLED";
  const answer = goalAchievedLabel(sprint.goalAchieved);
  const text = cancelled ? sprint.cancelReason : sprint.goalNote;

  return (
    <SectionCard title={cancelled ? "Why it was cancelled" : "Closing note"}>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
        {!cancelled && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
            <Typography variant="body2" color="text.secondary">
              Goal achieved
            </Typography>
            {answer ? (
              <ToneChip label={answer} tone={goalAchievedTone(sprint.goalAchieved)} tag />
            ) : (
              <Typography variant="body2" color="text.secondary">
                not recorded
              </Typography>
            )}
          </Box>
        )}
        <Typography
          variant="body2"
          sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: text ? "text.primary" : "text.secondary" }}
        >
          {text || (cancelled ? "No reason recorded." : "No note.")}
        </Typography>
      </Box>
    </SectionCard>
  );
};

export default SprintCloseNote;
