import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, Link, Tooltip, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { formatDate, formatMinutes } from "../../utils/format";
import { taskPath } from "../../utils/task";
import { timeEntryLabel } from "../../utils/timeLog";

// One entry of a time report: how long, then the day / the person / the task as asked, and the note as plain React
// text (never HTML). `actions` = { onEdit, onDelete } only for the caller's own entries in a project they can still
// write to; nobody gets them on someone else's time. `workspace` and `project` make the task key a link (left out in
// the narrow task panel, where the key is only a label).
const TimeReportEntry = ({ entry, showDate = true, showUser = false, showTask = false, workspace, project, actions, dense = false }) => {
  const label = timeEntryLabel(entry);
  const parts = [showDate && formatDate(entry.workDate), showUser && entry.user?.name].filter(Boolean);

  return (
    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, py: dense ? 1 : 1.25, borderTop: 1, borderColor: "divider" }}>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          <Box component="span" sx={{ fontWeight: 600 }}>
            {formatMinutes(entry.minutes)}
          </Box>
          {parts.length > 0 && (
            <Box component="span" sx={{ color: "text.secondary" }}>
              {" "}
              · {parts.join(" · ")}
            </Box>
          )}
        </Typography>
        {showTask && (
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            {workspace && project ? (
              <Link component={RouterLink} to={taskPath(workspace, project, entry.taskId)} underline="hover" color="inherit">
                {entry.taskKey}
              </Link>
            ) : (
              entry.taskKey
            )}{" "}
            · {entry.taskTitle}
          </Typography>
        )}
        {entry.note && (
          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {entry.note}
          </Typography>
        )}
      </Box>
      {actions && (
        <Box sx={{ display: "flex", flexShrink: 0, mt: -0.5 }}>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit ${label}`} onClick={() => actions.onEdit(entry)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" aria-label={`Delete ${label}`} onClick={() => actions.onDelete(entry)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
};

export default TimeReportEntry;
