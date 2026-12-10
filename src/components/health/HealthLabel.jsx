import { Box, Tooltip, Typography } from "@mui/material";
import ReportOutlinedIcon from "@mui/icons-material/ReportOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ToneChip from "../general/ToneChip";
import { healthLabel, healthReasonLines } from "../../utils/projectHealth";

// every label has its own icon, so it never relies on color alone (§7.1)
const ICONS = {
  AT_RISK: ReportOutlinedIcon,
  NEEDS_ATTENTION: WarningAmberOutlinedIcon,
  HEALTHY: CheckCircleOutlineIcon,
  COMPLETED: TaskAltIcon,
  ARCHIVED: Inventory2OutlinedIcon,
};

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

// A project's health label (PMP-184): "At risk" / "Needs attention" / "Healthy" in red / amber / green, or a neutral
// "Completed" / "Archived", each with an icon. Hover or keyboard focus shows the reasons. Used by the Overview's
// Project health card and the project lists. Nothing without a health answer (or with a label we don't know).
const HealthLabel = ({ health }) => {
  const meta = healthLabel(health?.label);
  if (!meta) return null;
  const Icon = ICONS[health.label];
  const lines = healthReasonLines(health);
  const chip = <ToneChip label={meta.text} tone={meta.tone} tag icon={<Icon />} />;
  // completed and archived projects have nothing to explain
  if (lines.length === 0) return chip;

  return (
    <Tooltip title={<ReasonList lines={lines} />} describeChild>
      {/* focusable, so the reasons open from the keyboard too; a click still reaches the row or card around it */}
      <Box
        component="span"
        tabIndex={0}
        sx={{
          display: "inline-flex",
          flexShrink: 0,
          borderRadius: 1,
          cursor: "default",
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
        }}
      >
        {chip}
      </Box>
    </Tooltip>
  );
};

export default HealthLabel;
