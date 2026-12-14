import { Box, Button, IconButton, LinearProgress, ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import { ZOOMS } from "../../utils/schedule";

// The Timeline's toolbar: on the right Refresh, Today and the Day / Week / Month zoom (AC 13–14); a thin line under
// it while a new answer loads, so the chart doesn't look stuck (in the gap above the chart, so nothing moves).
// `children` go on the left (the filters, the conflicts, the unscheduled tasks), `chips` (the picked filters) on a
// row of their own.
const TimelineToolbar = ({ zoom, onZoomChange, onToday, onRefresh, todayDisabled, loading, chips, children }) => (
  <Box sx={{ position: "relative" }}>
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
      {children}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, ml: { sm: "auto" } }}>
        <Tooltip title="Load the latest dates">
          <IconButton aria-label="Refresh" onClick={onRefresh} sx={{ width: 40, height: 40 }}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Go to today">
          {/* a disabled button sends no events, so the tooltip listens on a span */}
          <span>
            <Button variant="outlined" color="inherit" onClick={onToday} disabled={todayDisabled} sx={{ height: 40, fontWeight: 600 }}>
              Today
            </Button>
          </span>
        </Tooltip>
        <ToggleButtonGroup exclusive size="small" value={zoom} onChange={(_, value) => value && onZoomChange(value)} aria-label="Zoom">
          {Object.values(ZOOMS).map(({ value, label }) => (
            <ToggleButton key={value} value={value} sx={{ height: 40, px: 1.75, fontWeight: 600, textTransform: "none" }}>
              {label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
    </Box>
    {chips && <Box sx={{ mt: 1.25 }}>{chips}</Box>}
    {loading && <LinearProgress sx={{ position: "absolute", left: 0, right: 0, bottom: -9, height: 2 }} />}
  </Box>
);

export default TimelineToolbar;
