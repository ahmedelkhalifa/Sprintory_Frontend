import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Divider,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import DoDisturbOnOutlinedIcon from "@mui/icons-material/DoDisturbOnOutlined";
import ShowChartRoundedIcon from "@mui/icons-material/ShowChartRounded";
import ToneChip from "../general/ToneChip";
import { filterButtonSx } from "../tasks/filters/filterStyles";
import { SPRINT_STATUS } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { daysLeft, sprintProgress } from "../../utils/board";
import { formatEstimate } from "../../utils/task";

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

// "5 days left" or "Last day" (the end date counts as a day of the sprint); "" once it's past
const timeLeft = (endDate) => {
  const days = daysLeft(endDate);
  if (!days) return "";
  return days === 1 ? "Last day" : `${days} days left`;
};

// The sprint's details, opened from its name on the toolbar: name, status, dates, goal and how much is done
const SprintDetails = ({ sprint, pastEnd, left, percent, amount }) => (
  <Box sx={{ p: 2 }}>
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5 }}>
      <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
        {sprint.name}
      </Typography>
      <ToneChip label={SPRINT_STATUS.ACTIVE.label} tone={SPRINT_STATUS.ACTIVE.tone} tag />
      {pastEnd && <ToneChip label="Past end date" tone="warning.main" />}
    </Box>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
      {formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}
      {left && ` · ${left}`}
    </Typography>

    <Typography variant="body2" sx={{ mt: 2, fontWeight: 600 }}>
      Goal
    </Typography>
    <Typography variant="body2" color={sprint.goal ? "text.primary" : "text.secondary"} sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
      {sprint.goal || "No goal set."}
    </Typography>

    <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", gap: 2, mb: 0.75 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {percent}% done
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {amount}
      </Typography>
    </Box>
    <LinearProgress variant="determinate" value={percent} color="success" aria-hidden sx={{ height: 8, borderRadius: 4 }} />
  </Box>
);

// The Scrum board's active sprint, on the right of the filter row (like Jira's board): the sprint's name (opens its
// dates, goal and points), the time left or "Past end date", how much is done (by estimate, or by task count while
// nothing is estimated), Complete sprint for the Scrum Master (`canComplete`, MANAGE_SPRINTS) and a ⋯ menu with
// View burndown (`burndownPath`, PMP-157, for everyone) and Cancel sprint for the Product Owner / Project Manager
// (`canCancel`, CANCEL_SPRINTS). `overdue` is the board's `activeSprint.overdue` (the backend counts days in UTC);
// without it the end date decides. On phones it's one row: the name with the time left in one button (the % is in
// its details), then "Complete" and ⋯.
const SprintBoardHeader = ({
  sprint,
  tasks,
  columns,
  overdue,
  canComplete = false,
  canCancel = false,
  burndownPath,
  onCompleteSprint,
  onCancelSprint,
}) => {
  const [detailsAnchor, setDetailsAnchor] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);

  const progress = sprintProgress(tasks, columns);
  const byEstimate = progress.totalEstimate > 0;
  const done = byEstimate ? progress.doneEstimate : progress.doneCount;
  const total = byEstimate ? progress.totalEstimate : progress.totalCount;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const amount = byEstimate ? `${formatEstimate(done)} of ${formatEstimate(total)} points` : `${done} of ${plural(total, "task")}`;
  const pastEnd = overdue ?? daysLeft(sprint.endDate) === 0;
  const left = pastEnd ? "" : timeLeft(sprint.endDate);

  const cancel = () => {
    setMenuAnchor(null);
    onCancelSprint();
  };

  return (
    // phones: one row, the sprint button filling it (with the time left inside), then Complete and ⋯
    <Box
      sx={{
        display: "flex",
        flexWrap: { xs: "nowrap", sm: "wrap" },
        alignItems: "center",
        columnGap: { xs: 1, sm: 2 },
        rowGap: 1,
        width: { xs: "100%", sm: "auto" },
      }}
    >
      <Button
        variant="outlined"
        color="inherit"
        endIcon={<KeyboardArrowDownIcon />}
        onClick={(event) => setDetailsAnchor(event.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={Boolean(detailsAnchor)}
        aria-label={`${sprint.name}, sprint details`}
        sx={{
          ...filterButtonSx(false),
          maxWidth: { xs: "none", sm: 240 },
          flex: { xs: "1 1 auto", sm: "0 1 auto" },
          minWidth: 0,
          justifyContent: "flex-start",
          "& .MuiButton-endIcon": { ml: { xs: "auto", sm: 1 }, pl: { xs: 0.5, sm: 0 } },
        }}
      >
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {sprint.name}
          {/* phones: the time left rides in the button instead of beside it */}
          {(pastEnd || left) && (
            <Box
              component="span"
              sx={{ display: { xs: "inline", sm: "none" }, fontWeight: 400, color: pastEnd ? "warning.main" : "text.secondary" }}
            >
              {` · ${pastEnd ? "Past end date" : left}`}
            </Box>
          )}
        </Box>
      </Button>

      {/* still active after its end date: the Scrum Master gets a daily reminder to close it */}
      {pastEnd ? (
        <Box sx={{ display: { xs: "none", sm: "flex" } }}>
          <ToneChip label="Past end date" tone="warning.main" />
        </Box>
      ) : (
        left && (
          <Box sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 0.75, color: "text.secondary" }}>
            <ScheduleOutlinedIcon fontSize="small" />
            <Typography variant="body2" sx={{ fontWeight: 600, color: "text.primary", whiteSpace: "nowrap" }}>
              {left}
            </Typography>
          </Box>
        )
      )}

      {/* phones: in the details panel only */}
      <Box sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 1 }}>
        <LinearProgress
          variant="determinate"
          value={percent}
          color="success"
          aria-label="Sprint progress"
          aria-valuetext={`${percent}% done, ${amount}`}
          sx={{ width: 88, height: 6, borderRadius: 3, display: { xs: "none", md: "block" } }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
          {percent}% done
        </Typography>
      </Box>

      {(burndownPath || canComplete || canCancel) && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
          {canComplete && (
            <Button variant="contained" onClick={onCompleteSprint} aria-label="Complete sprint" sx={{ height: 40 }}>
              Complete
              {/* "Complete" alone on phones, where the row is short */}
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, whiteSpace: "pre" }}>
                {" sprint"}
              </Box>
            </Button>
          )}
          {(burndownPath || canCancel) && (
            <Tooltip title="Sprint actions">
              <IconButton aria-label="Sprint actions" onClick={(event) => setMenuAnchor(event.currentTarget)} sx={{ width: 40, height: 40 }}>
                <MoreHorizIcon />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      )}

      <Popover
        open={Boolean(detailsAnchor)}
        anchorEl={detailsAnchor}
        onClose={() => setDetailsAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": `${sprint.name} details`,
            sx: { mt: 0.75, width: 340, maxWidth: "calc(100vw - 32px)" },
          },
        }}
      >
        <SprintDetails sprint={sprint} pastEnd={pastEnd} left={left} percent={percent} amount={amount} />
      </Popover>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 200 } } }}
      >
        {burndownPath && (
          <MenuItem component={RouterLink} to={burndownPath} onClick={() => setMenuAnchor(null)}>
            <ListItemIcon>
              <ShowChartRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>View burndown</ListItemText>
          </MenuItem>
        )}
        {burndownPath && canCancel && <Divider />}
        {canCancel && (
          <MenuItem onClick={cancel} sx={{ color: "error.main" }}>
            <ListItemIcon sx={{ color: "inherit" }}>
              <DoDisturbOnOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Cancel sprint</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default SprintBoardHeader;
