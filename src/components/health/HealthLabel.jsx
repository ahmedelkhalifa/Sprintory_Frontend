import { Box, Tooltip, Typography } from "@mui/material";
import HealthPill from "./HealthPill";
import { healthLabel, healthReasonLines } from "../../utils/projectHealth";

// the tooltip: one reason per line, a bullet list once there are several
const ReasonList = ({ lines }) => (
  <Box component="ul" sx={{ m: 0, py: 0.25, pl: lines.length > 1 ? 2 : 0, listStyle: lines.length > 1 ? "disc" : "none" }}>
    {lines.map((line) => (
      <Typography key={line} component="li" variant="caption" sx={{ display: "list-item" }}>
        {line}
      </Typography>
    ))}
  </Box>
);

// A project's health label (PMP-184): a pill with a dot, "At risk" / "Needs attention" / "Healthy" in red / amber /
// green, or a neutral "Completed" / "Archived"; the words always say it too, so it never relies on color alone.
// Hover or keyboard focus shows the reasons. `size` "medium" on the Overview's card, "small" in the project lists;
// `quiet` is the Overview's chip look (HealthPill). Nothing without a health answer (or with a label we don't know).
const HealthLabel = ({ health, size = "small", quiet = false }) => {
  const meta = healthLabel(health?.label);
  if (!meta) return null;
  const lines = healthReasonLines(health);
  const pill = (
    <HealthPill tone={meta.tone} size={size} quiet={quiet} dot>
      {meta.text}
    </HealthPill>
  );
  // completed and archived projects have nothing to explain
  if (lines.length === 0) return pill;

  return (
    <Tooltip title={<ReasonList lines={lines} />} describeChild>
      {/* focusable, so the reasons open from the keyboard too; a click still reaches the row or card around it */}
      <Box
        component="span"
        tabIndex={0}
        sx={{
          display: "inline-flex",
          flexShrink: 0,
          borderRadius: quiet ? 2 : 999,
          cursor: "default",
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
        }}
      >
        {pill}
      </Box>
    </Tooltip>
  );
};

export default HealthLabel;
