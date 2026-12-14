import { Box, Paper, Tooltip, Typography } from "@mui/material";
import DotLabel from "../general/DotLabel";
import { CARD_PX } from "../projects/overview/cardLayout";
import { unestimatedTasksText } from "../../utils/progressReport";
import { goalAchievedMeta, sprintCompletion, sprintOutcomeParts, sprintScopeText } from "../../utils/sprintReport";

const BLOCK_SX = { px: CARD_PX, py: 3, minWidth: 0 };

const Caption = ({ children }) => (
  <Typography variant="caption" component="h3" sx={{ color: "text.secondary", fontWeight: 500 }}>
    {children}
  </Typography>
);

// the goal, then how it went (a completed sprint) or why the sprint was cancelled
const Goal = ({ sprint }) => {
  const outcome = sprint.status === "COMPLETED" && sprint.goalAchieved ? goalAchievedMeta(sprint.goalAchieved) : null;
  const reason = sprint.status === "CANCELLED" ? sprint.cancelReason : "";

  return (
    <Box sx={BLOCK_SX}>
      <Caption>Sprint goal</Caption>
      <Typography
        variant="h6"
        component="p"
        sx={{ mt: 0.75, fontWeight: 500, overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}
      >
        {sprint.goal || "No goal was set."}
      </Typography>
      {outcome && (
        <Box sx={{ mt: 2 }}>
          <DotLabel label={outcome.label} tone={outcome.tone} />
          {sprint.goalNote && (
            <Typography variant="body1" sx={{ mt: 0.5, color: "text.secondary", overflowWrap: "anywhere" }}>
              {sprint.goalNote}
            </Typography>
          )}
        </Box>
      )}
      {reason && (
        <Box sx={{ mt: 2 }}>
          <Caption>Why it was cancelled</Caption>
          <Typography variant="body1" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
            {reason}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

// the share of the planned work done, then one bar of what was done and what wasn't, its legend with the numbers,
// and how the scope changed
const Completion = ({ report }) => {
  const completion = sprintCompletion(report);
  const parts = sprintOutcomeParts(report);
  const shown = parts.filter((part) => part.value > 0);
  const scope = sprintScopeText(report);

  return (
    // the color is set at md too: a border set in a media query starts over in the text's color
    <Box sx={{ ...BLOCK_SX, borderTop: { xs: 1, md: 0 }, borderLeft: { md: 1 }, borderColor: { xs: "divider", md: "divider" } }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.25 }}>
        <Typography component="p" sx={{ fontSize: 36, fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.02em" }}>
          {completion.percent}
        </Typography>
        <Typography variant="body1">{completion.text}</Typography>
      </Box>
      {completion.detail && (
        <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
          {completion.detail}
        </Typography>
      )}

      {parts.length > 0 && (
        <>
          <Box
            role="img"
            aria-label={parts.map((part) => `${part.label}: ${part.detail}`).join(", ")}
            sx={{
              mt: 2,
              display: "flex",
              gap: "2px",
              height: 10,
              borderRadius: 999,
              overflow: "hidden",
              bgcolor: shown.length ? "transparent" : "action.selected",
            }}
          >
            {shown.map((part) => (
              <Tooltip key={part.key} title={`${part.label}: ${part.detail}`} followCursor>
                <Box sx={{ flex: `${part.value} 1 0`, minWidth: 6, bgcolor: part.tone }} />
              </Tooltip>
            ))}
          </Box>
          <Box component="ul" sx={{ m: 0, p: 0, mt: 1.5, listStyle: "none", display: "flex", flexWrap: "wrap", columnGap: 4, rowGap: 1 }}>
            {parts.map((part) => (
              <Box component="li" key={part.key} sx={{ display: "flex", gap: 1 }}>
                <Box aria-hidden="true" sx={{ width: 10, height: 10, mt: "5px", borderRadius: 0.75, flexShrink: 0, bgcolor: part.tone }} />
                <div>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {part.label}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {part.detail}
                  </Typography>
                </div>
              </Box>
            ))}
          </Box>
        </>
      )}

      {scope && (
        <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
          {scope}
        </Typography>
      )}
      {report.unestimatedTasks > 0 && (
        <Typography variant="body2" sx={{ mt: scope ? 0.5 : 2, color: "text.secondary" }}>
          {unestimatedTasksText(report.unestimatedTasks)}
        </Typography>
      )}
    </Box>
  );
};

// What the sprint set out to do and how much of it happened, side by side in one panel (one column when narrow)
const SprintOutcome = ({ report, sx }) => (
  <Paper
    variant="outlined"
    sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, overflow: "hidden", ...sx }}
  >
    <Goal sprint={report.sprint} />
    <Completion report={report} />
  </Paper>
);

export default SprintOutcome;
