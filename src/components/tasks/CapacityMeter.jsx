import { Box, Tooltip, Typography } from "@mui/material";
import { Meter } from "./SprintProgress";
import { formatEstimate } from "../../utils/task";
import { hoverTransition } from "../../theme/motion";

// A planned sprint's points (`total`) against its capacity: "18 of 24 pts planned" over a bar, amber once over (the bar
// then stays full). Without a capacity only the total shows. `fullWidth` fills the place it's in.
const CapacityMeter = ({ total, capacity = null, fullWidth = false }) => {
  if (capacity === null) {
    return (
      <Tooltip title="Story points planned">
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: "text.secondary" }}>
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
        <Meter value={formatEstimate(total)} rest={`of ${formatEstimate(capacity)} pts planned`} warn={over} fullWidth={fullWidth}>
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

export default CapacityMeter;
