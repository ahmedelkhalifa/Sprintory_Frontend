import { Box } from "@mui/material";

// at most this many "past the end" cells, so a long-overdue sprint doesn't squeeze its own days
const MAX_OVERDUE_CELLS = 5;

// A sprint's days as a strip of cells (Sprintory's day-strip): gone (filled), today (outlined), still to come (gray),
// past the end (red). `days` comes from sprintDays (utils/myWork.js); `label` words it for screen readers.
// Used by the home page's Active sprints and the Sprints tab.
const DayStrip = ({ days, label, height = 8, sx }) => {
  const overdueCells = Math.min(days.overdue, MAX_OVERDUE_CELLS);
  const cells = [
    ...Array.from({ length: days.total }, (_, i) => {
      if (i < days.current) return "gone";
      return i === days.current ? "today" : "ahead";
    }),
    ...Array(overdueCells).fill("over"),
  ];

  return (
    <Box
      role="img"
      aria-label={label}
      sx={{ display: "grid", gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`, gap: "2px", ...sx }}
    >
      {cells.map((state, i) => (
        <Box
          key={i}
          sx={{
            height,
            // round ends like a progress bar's, nearly square days in between
            borderRadius: "1px",
            "&:first-of-type": { borderTopLeftRadius: height / 2, borderBottomLeftRadius: height / 2 },
            "&:last-of-type": { borderTopRightRadius: height / 2, borderBottomRightRadius: height / 2 },
            bgcolor: { gone: "primary.main", today: "background.paper", ahead: "action.selected", over: "error.main" }[state],
            ...(state === "today" && { boxShadow: (t) => `inset 0 0 0 2px ${t.palette.primary.main}` }),
          }}
        />
      ))}
    </Box>
  );
};

export default DayStrip;
