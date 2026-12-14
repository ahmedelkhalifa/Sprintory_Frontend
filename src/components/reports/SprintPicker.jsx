import { useState } from "react";
import { Box, ButtonBase, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Tooltip, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { SPRINT_STATUS } from "../../constants/tasks";
import { hoverTransition, pressable } from "../../theme/motion";
import { adjacentSprintIds, sprintDateRange } from "../../utils/sprintReport";

// The title of a report about one sprint is its picker: the sprint's name opens the list (newest first, "Load older
// sprints" at its end), and the arrows after it step to the older / newer sprint. `onLoadMore` answers the next page,
// or null; leave it and `hasMore` out when every sprint is loaded. `report` ("Burndown") is said before the name.
const SprintPicker = ({ options, sprintId, name, report, hasMore = false, loadingMore = false, onChange, onLoadMore }) => {
  const [anchor, setAnchor] = useState(null);
  const { older, newer } = adjacentSprintIds(options, sprintId);

  const goOlder = async () => {
    if (older) return onChange(older);
    if (!onLoadMore) return;
    // the next older sprint is on a page not loaded yet
    const page = await onLoadMore();
    const next = page?.content?.find((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED");
    if (next) onChange(String(next.id));
  };

  const pick = (value) => {
    setAnchor(null);
    if (value !== String(sprintId)) onChange(value);
  };

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
      <Typography variant="h5" component="h2" sx={{ minWidth: 0, display: "flex", alignItems: "center" }}>
        {report && (
          <Box component="span" sx={{ flexShrink: 0, mr: 1, color: "text.secondary", fontWeight: 500 }}>
            {report} ·
          </Box>
        )}
        <ButtonBase
          onClick={(event) => setAnchor(event.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          sx={{
            font: "inherit",
            // the name starts on the page edge; its hover pill reaches 6px past it
            minWidth: 0,
            maxWidth: "calc(100% + 6px)",
            ml: -0.75,
            px: 0.75,
            py: 0.25,
            gap: 0.5,
            borderRadius: 1.5,
            ...pressable(0.98, hoverTransition("background-color")),
            "&:hover, &[aria-expanded='true']": { bgcolor: "action.hover" },
          }}
        >
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {name}
          </Box>
          <KeyboardArrowDownIcon fontSize="small" sx={{ flexShrink: 0, color: "text.secondary" }} />
        </ButtonBase>
      </Typography>
      <Box sx={{ display: "flex", flexShrink: 0 }}>
        <Tooltip title="Older sprint">
          <span>
            <IconButton size="small" aria-label="Older sprint" disabled={!older && (!hasMore || loadingMore)} onClick={goOlder}>
              <ChevronLeftRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Newer sprint">
          <span>
            <IconButton size="small" aria-label="Newer sprint" disabled={!newer} onClick={() => onChange(newer)}>
              <ChevronRightRoundedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      <Menu
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { mt: 0.75, minWidth: 280, maxWidth: 400, maxHeight: 420 } } }}
      >
        {options.map((option) => {
          const selected = option.value === String(sprintId);
          const status = SPRINT_STATUS[option.status];
          return (
            <MenuItem key={option.value} selected={selected} onClick={() => pick(option.value)}>
              <ListItemIcon>{selected && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
              <ListItemText
                primary={option.name}
                secondary={sprintDateRange(option.startDate, option.endDate) || "No dates"}
                slotProps={{ primary: { noWrap: true }, secondary: { variant: "caption" } }}
              />
              {/* most are completed, so only the others say what they are */}
              {status && option.status !== "COMPLETED" && (
                <Typography variant="caption" component="span" sx={{ ml: 2, color: status.tone }}>
                  {status.label}
                </Typography>
              )}
            </MenuItem>
          );
        })}
        {hasMore && (
          <MenuItem disabled={loadingMore} onClick={onLoadMore} sx={{ color: "primary.main", justifyContent: "center" }}>
            {loadingMore ? "Loading older sprints…" : "Load older sprints"}
          </MenuItem>
        )}
      </Menu>
    </Box>
  );
};

export default SprintPicker;
