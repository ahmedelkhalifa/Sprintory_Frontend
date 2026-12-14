// A small switch between two or three views (ToggleButtonGroup): one quiet box, the chosen one filled gray, so it
// never competes with the page's blue button. `height` is the toolbar's.
export const segmentedSx = (height) => ({
  height,
  p: "3px",
  border: 1,
  borderColor: "divider",
  borderRadius: 2,
  boxSizing: "border-box",
  "& .MuiToggleButton-root": {
    m: 0,
    px: 1.25,
    py: 0,
    border: 0,
    borderRadius: 1,
    fontSize: 13,
    fontWeight: 500,
    textTransform: "none",
    color: "text.secondary",
    "&.Mui-selected": { color: "text.primary" },
  },
});
