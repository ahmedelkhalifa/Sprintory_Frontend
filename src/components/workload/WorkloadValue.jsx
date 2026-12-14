import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import { isWorkloadAlert, workloadLevel } from "../../utils/workload";

// read only by screen readers: the level in words next to its color and icon
const HIDDEN_SX = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

// a theme color from its path, e.g. "error.main" -> theme.palette.error.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// A total in percent in its level's look (the server's level, never worked out here): near full (81–100%) and
// overallocated (>100%) get their color on a light tint, an icon and the level in words; 0% is grey. Used by the
// Workload table and the Team capacity card.
const WorkloadValue = ({ total, level }) => {
  const { label, tone } = workloadLevel(level);
  const alert = isWorkloadAlert(level);
  return (
    <Box
      component="span"
      sx={(theme) => ({
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        gap: 0.25,
        px: 1,
        py: 0.25,
        borderRadius: 999,
        fontSize: 13,
        fontVariantNumeric: "tabular-nums",
        fontWeight: alert ? 700 : 500,
        color: tone,
        ...(alert && { bgcolor: alpha(paletteColor(theme, tone), 0.12) }),
      })}
    >
      <WorkloadLevelIcon level={level} />
      {total}%
      {label && <Box component="span" sx={HIDDEN_SX}>{`, ${label}`}</Box>}
    </Box>
  );
};

export default WorkloadValue;
