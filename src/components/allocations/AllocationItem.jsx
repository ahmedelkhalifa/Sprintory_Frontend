import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, Link, Tooltip, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineRounded";
import ToneChip from "../general/ToneChip";
import { allocationPeriod, isPastAllocation } from "../../utils/allocation";
import { taskPath } from "../../utils/task";

// One allocation: percent and period, for a task allocation the task (indented, linking to it), the note as plain
// text, a past one greyed out, and Edit / Delete for people who may change it. `showPerson` names the person
// (the task's section lists several people's allocations)
const AllocationItem = ({ workspace, project, allocation, today, canManage, showPerson = false, onEdit, onRemove }) => {
  const past = isPastAllocation(allocation, today);
  const { task } = allocation;
  const label = `${allocation.percent}% ${task ? `on ${task.key} ` : ""}(${allocationPeriod(allocation)})`;

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        py: 1,
        pl: task && !showPerson ? 4 : 0,
        color: past ? "text.disabled" : "text.primary",
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1, rowGap: 0.5 }}>
          {showPerson && (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {allocation.user.name}
            </Typography>
          )}
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {allocation.percent}%
          </Typography>
          <Typography variant="body2" color={past ? "text.disabled" : "text.secondary"}>
            {allocationPeriod(allocation)}
          </Typography>
          {task && !showPerson && (
            <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
              <Link component={RouterLink} to={taskPath(workspace, project, task.id)} underline="hover" sx={{ fontWeight: 600 }}>
                {task.key}
              </Link>{" "}
              <Box component="span" title={task.title}>
                {task.title}
              </Box>
            </Typography>
          )}
          {past && <ToneChip tag label="Past" tone="text.secondary" />}
        </Box>
        {/* plain React text, never HTML */}
        {allocation.note && (
          <Typography variant="body2" color={past ? "text.disabled" : "text.secondary"} sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
            {allocation.note}
          </Typography>
        )}
      </Box>
      {canManage && (
        <Box sx={{ display: "flex", flexShrink: 0 }}>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit allocation ${label}`} onClick={() => onEdit(allocation)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Remove">
            <IconButton size="small" aria-label={`Remove allocation ${label}`} onClick={() => onRemove(allocation)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
};

export default AllocationItem;
