import { Box, Tooltip } from "@mui/material";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import { useTaskRisk } from "./TaskRiskContext";
import { RISK_LEVELS, riskLevelOf, riskText } from "../../utils/insight";

// The delay-risk marker of a task (PMP-198, R35): shown for a WARNING or CRITICAL `riskLevel` from the task response (the
// backend worked it out like the insight, and a dismissed risk has none), so no request per card. The words are in its
// label, the color only backs them. Clicking it opens "Why?" (TaskRiskProvider); on a board card the click, press and keys
// stay with the marker so they don't open the task or start a drag. Nothing for a task without a risk.
const RiskMarker = ({ task, size = 16 }) => {
  const level = riskLevelOf(task);
  const risk = useTaskRisk();
  if (!level) return null;

  const text = riskText(level);
  const label = risk ? `${text}. Why?` : text;
  const Icon = level === "CRITICAL" ? ErrorOutlineRoundedIcon : WarningAmberRoundedIcon;
  const stop = (event) => event.stopPropagation();
  const open = (event) => {
    event.stopPropagation();
    risk.openWhy(task.id);
  };

  return (
    <Tooltip title={label}>
      <Box
        component={risk ? "button" : "span"}
        {...(risk
          ? { type: "button", onClick: open, onPointerDown: stop, onKeyDown: stop, "aria-haspopup": "dialog", "aria-label": label }
          : { role: "img", "aria-label": label })}
        sx={{
          display: "inline-flex",
          alignItems: "center",
          flexShrink: 0,
          p: 0,
          border: 0,
          bgcolor: "transparent",
          color: RISK_LEVELS[level].tone,
          cursor: risk ? "pointer" : "inherit",
          borderRadius: 0.5,
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
        }}
      >
        <Icon sx={{ fontSize: size }} />
      </Box>
    </Tooltip>
  );
};

export default RiskMarker;
