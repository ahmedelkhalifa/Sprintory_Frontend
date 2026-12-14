import { Box, Typography } from "@mui/material";
import DotLabel from "../general/DotLabel";
import { idealTodayText, remainingText, scopeText, unestimatedText } from "../../utils/burndown";

// green while there's nothing to do about it; only a running sprint has one
const STATUS = {
  ON_TRACK: { label: "On track", tone: "success.main" },
  AHEAD: { label: "Ahead", tone: "success.main" },
  BEHIND: { label: "Behind", tone: "error.main" },
};

// One line above the chart: the work left and whether that's on the ideal line, then in gray what's done and what
// the sprint started with. Every number is the response's.
const BurndownSummary = ({ burndown }) => {
  const { summary, unit } = burndown;
  const left = remainingText(burndown);
  const status = STATUS[burndown.status];
  // with all the work done, what should be left says nothing
  const ideal = status && left.value ? idealTodayText(burndown) : "";

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 2.5, rowGap: 0.5 }}>
        <Typography variant="h4" component="p">
          {left.value}{" "}
          <Box component="span" sx={left.value ? { typography: "body1", fontWeight: 500 } : { typography: "h5" }}>
            {left.text}
          </Box>
        </Typography>
        {status && (
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1 }}>
            <DotLabel label={status.label} tone={status.tone} />
            {ideal && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {ideal}
              </Typography>
            )}
          </Box>
        )}
        <Typography variant="body2" sx={{ ml: { md: "auto" }, color: "text.secondary" }}>
          {scopeText(burndown)}
        </Typography>
      </Box>
      {unit === "POINTS" && summary.unestimatedTasks > 0 && (
        <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
          {unestimatedText(summary.unestimatedTasks)}
        </Typography>
      )}
    </Box>
  );
};

export default BurndownSummary;
