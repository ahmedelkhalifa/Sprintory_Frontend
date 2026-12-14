import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import ClampedContent from "../general/ClampedContent";
import DotLabel from "../general/DotLabel";
import { RETRO_STATUS } from "../../constants/retro";
import { formatDate, formatDateRange } from "../../utils/format";
import { goalAchievedLabel, goalAchievedTone, sprintPath } from "../../utils/sprint";

// about three lines of the 13px body text, then "Show the full note"
const NOTE_HEIGHT = 60;

const textSx = { whiteSpace: "pre-wrap", overflowWrap: "anywhere" };

// one line of the recap (a <dl> entry): its gray name, then the text
const Recap = ({ label, children }) => (
  <>
    <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
      {label}
    </Typography>
    <Box component="dd" sx={{ m: 0, minWidth: 0, maxWidth: "90ch" }}>
      {children}
    </Box>
  </>
);

// The top of a retro's page, right on the page: its title and state with the sprint's dates, then how the sprint ended
// (the goal, and the Scrum Master's answer and note or why it was cancelled), so the team remembers what it's talking
// about. `actions` are its buttons, at the right end.
const RetroHeader = ({ retro, workspace, project, actions }) => {
  const { sprint } = retro;
  const status = RETRO_STATUS[retro.status] ?? RETRO_STATUS.OPEN;
  const cancelled = sprint.status === "CANCELLED";
  const answer = goalAchievedLabel(sprint.goalAchieved);
  const note = cancelled ? sprint.cancelReason : sprint.goalNote;
  const dates = formatDateRange(sprint.startDate, sprint.endDate);

  return (
    <Box component="header">
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            minHeight: 30,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            columnGap: 1.5,
            rowGap: 0.5,
          }}
        >
          {/* as strong as a sprint's name in the Backlog */}
          <Typography
            variant="h6"
            component="h2"
            sx={{ fontSize: 18, lineHeight: 1.3, letterSpacing: "-0.015em", overflowWrap: "anywhere" }}
          >
            {retro.title}
          </Typography>
          <DotLabel label={status.label} tone={status.tone} />
          <Typography variant="body2" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
            {dates && `${dates} · `}
            <Link component={RouterLink} to={sprintPath(workspace, project, sprint.id)} underline="hover">
              View sprint
            </Link>
          </Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>{actions}</Box>
      </Box>

      <Box
        component="dl"
        sx={{ m: 0, mt: 1.5, display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr)", columnGap: 2.5, rowGap: 0.5 }}
      >
        <Recap label="Sprint goal">
          <Typography variant="body2" sx={{ ...textSx, color: sprint.goal ? "text.primary" : "text.secondary" }}>
            {sprint.goal || "No goal set."}
          </Typography>
        </Recap>
        <Recap label={cancelled ? "Cancelled" : "Achieved"}>
          <ClampedContent maxHeight={NOTE_HEIGHT} moreLabel="Show the full note" lessLabel="Show less">
            <Typography variant="body2" sx={{ ...textSx, color: note ? "text.primary" : "text.secondary" }}>
              {!cancelled && answer && (
                <Box component="span" sx={{ color: goalAchievedTone(sprint.goalAchieved), fontWeight: 500 }}>
                  {answer}
                  {note && " · "}
                </Box>
              )}
              {note || (cancelled ? "No reason recorded." : !answer && "Not recorded.")}
            </Typography>
          </ClampedContent>
        </Recap>
        {retro.closedAt && (
          <Recap label="Closed">
            <Typography variant="body2" sx={textSx}>
              {formatDate(retro.closedAt)}
              {retro.closedBy && ` by ${retro.closedBy.name}`}
            </Typography>
          </Recap>
        )}
      </Box>
    </Box>
  );
};

export default RetroHeader;
