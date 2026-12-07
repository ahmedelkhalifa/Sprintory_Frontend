import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";

// the icon next to a near-full (81–100%) or overallocated (>100%) number, so the level never relies on color alone;
// nothing for the other levels. Decorative: the level is also in words
const WorkloadLevelIcon = ({ level, size = 15 }) => {
  if (level === "OVERALLOCATED") return <ErrorOutlineRoundedIcon sx={{ fontSize: size }} aria-hidden />;
  if (level === "NEAR_FULL") return <WarningAmberRoundedIcon sx={{ fontSize: size }} aria-hidden />;
  return null;
};

export default WorkloadLevelIcon;
