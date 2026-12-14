import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import DoDisturbOnOutlinedIcon from "@mui/icons-material/DoDisturbOnOutlined";
import ShowChartRoundedIcon from "@mui/icons-material/ShowChartRounded";
import ToneChip from "../general/ToneChip";
import SprintProgress from "../tasks/SprintProgress";
import { SPRINT_STATUS } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { daysLeft, daysLeftText } from "../../utils/board";

// The sprint's details, opened from its name on the toolbar: name, status, dates, goal and how much is done
const SprintDetails = ({ sprint, time, timeColor, tasks }) => (
  <Box sx={{ p: 2 }}>
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5 }}>
      <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
        {sprint.name}
      </Typography>
      <ToneChip label={SPRINT_STATUS.ACTIVE.label} tone={SPRINT_STATUS.ACTIVE.tone} tag />
    </Box>
    <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
      {formatDate(sprint.startDate)} – {formatDate(sprint.endDate)}
      {time && (
        <Box component="span" sx={{ color: timeColor }}>
          {` · ${time}`}
        </Box>
      )}
    </Typography>

    <Typography variant="body2" sx={{ mt: 2, fontWeight: 600 }}>
      Goal
    </Typography>
    <Typography variant="body2" sx={{ mt: 0.25, color: sprint.goal ? "text.primary" : "text.secondary", overflowWrap: "anywhere" }}>
      {sprint.goal || "No goal set."}
    </Typography>

    <Box sx={{ mt: 2 }}>
      <SprintProgress tasks={tasks} fullWidth />
    </Box>
  </Box>
);

// The Scrum board's active sprint, on the right of the filter row (like Jira's board): the sprint's name (opens its
// dates, goal and points), the time left or "Past end date" in amber, how much is done (the Backlog's bar,
// SprintProgress), Complete sprint for the Scrum Master (`canComplete`, MANAGE_SPRINTS) and a ⋯ menu with
// View burndown (`burndownPath`, PMP-157, for everyone) and Cancel sprint for the Product Owner / Project Manager
// (`canCancel`, CANCEL_SPRINTS). `overdue` is the board's `activeSprint.overdue` (the backend counts days in UTC);
// without it the end date decides. On phones it's one row: the name with the time left in one button (the progress is
// in its details), then "Complete" and ⋯.
const SprintBoardHeader = ({
  sprint,
  tasks,
  overdue,
  canComplete = false,
  canCancel = false,
  burndownPath,
  onCompleteSprint,
  onCancelSprint,
}) => {
  const [detailsAnchor, setDetailsAnchor] = useState(null);
  const [menuAnchor, setMenuAnchor] = useState(null);

  const pastEnd = overdue ?? daysLeft(sprint.endDate) === 0;
  const time = pastEnd ? "Past end date" : daysLeftText(sprint.endDate);
  const timeColor = pastEnd ? "warning.main" : "text.secondary";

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
      {/* the name opens the details; on phones it's a boxed button filling the row */}
      <Button
        color="inherit"
        endIcon={<KeyboardArrowDownIcon />}
        onClick={(event) => setDetailsAnchor(event.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={Boolean(detailsAnchor)}
        aria-label={`${sprint.name}, sprint details`}
        sx={{
          height: 40,
          px: 1.25,
          fontWeight: 600,
          border: { xs: 1, sm: 0 },
          borderColor: { xs: "divider", sm: "transparent" },
          maxWidth: { xs: "none", sm: 240 },
          flex: { xs: "1 1 auto", sm: "0 1 auto" },
          minWidth: 0,
          justifyContent: "flex-start",
          "& .MuiButton-endIcon": { ml: { xs: "auto", sm: 0.5 }, pl: { xs: 0.5, sm: 0 } },
        }}
      >
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {sprint.name}
          {/* phones: the time left rides in the button instead of beside it */}
          {time && (
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" }, fontWeight: 400, color: timeColor }}>
              {` · ${time}`}
            </Box>
          )}
        </Box>
      </Button>

      {/* past its end date and still active: the Scrum Master gets a daily reminder to close it */}
      {time && (
        <Typography variant="body2" sx={{ display: { xs: "none", sm: "block" }, ml: -1, color: timeColor, whiteSpace: "nowrap" }}>
          {time}
        </Typography>
      )}

      {/* phones: in the details panel only */}
      <Box sx={{ display: { xs: "none", sm: "block" } }}>
        <SprintProgress tasks={tasks} />
      </Box>

      {(burndownPath || canComplete || canCancel) && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
          {canComplete && (
            // outlined: the page's one blue button is the header's Create task
            <Button variant="outlined" onClick={onCompleteSprint} aria-label="Complete sprint" sx={{ height: 40 }}>
              Complete
              {/* "Complete" alone on phones, where the row is short */}
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, whiteSpace: "pre" }}>
                {" sprint"}
              </Box>
            </Button>
          )}
          {(burndownPath || canCancel) && (
            <Tooltip title="Sprint actions">
              <IconButton
                aria-label="Sprint actions"
                aria-haspopup="menu"
                aria-expanded={Boolean(menuAnchor)}
                onClick={(event) => setMenuAnchor(event.currentTarget)}
                sx={{ width: 40, height: 40 }}
              >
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
        <SprintDetails sprint={sprint} time={time} timeColor={timeColor} tasks={tasks} />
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
