import { Box, Tooltip, Typography } from "@mui/material";
import FlagCircleOutlinedIcon from "@mui/icons-material/FlagCircleOutlined";
import { formatDate } from "../../utils/format";

// A task's milestone on Board cards and Backlog rows: a flag and the name in small gray text, metadata rather than a
// status lozenge, so it never outweighs the task's title. Long names end in "…"; the tooltip has the full name and
// the target date.
const MilestoneChip = ({ milestone }) => {
  if (!milestone) return null;
  const title = `Milestone: ${milestone.name}${milestone.targetDate ? ` · target date ${formatDate(milestone.targetDate)}` : ""}`;

  return (
    <Tooltip title={title}>
      <Box
        component="span"
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, maxWidth: "100%", minWidth: 0, color: "text.secondary" }}
      >
        <FlagCircleOutlinedIcon sx={{ fontSize: 14, flexShrink: 0 }} />
        <Typography variant="caption" noWrap sx={{ color: "inherit" }}>
          {milestone.name}
        </Typography>
      </Box>
    </Tooltip>
  );
};

export default MilestoneChip;
