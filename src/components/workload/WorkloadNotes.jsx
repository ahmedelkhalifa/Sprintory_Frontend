import { Box, Typography } from "@mui/material";

// the line's height under the table, kept on the screen with it
export const NOTES_HEIGHT = 36;

// the bars' colors (loadTint)
const LEGEND = [
  { label: "Up to 80%", color: "primary.main" },
  { label: "Near full, 81 – 100%", color: "warning.main" },
  { label: "Over 100%", color: "error.main" },
];

// under the table: what the colors mean and what a number counts
const WorkloadNotes = ({ granularity }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2.5, rowGap: 0.5, pt: 1.5, px: 0.5 }}>
    {LEGEND.map(({ label, color }) => (
      <Typography key={label} variant="caption" sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "text.secondary" }}>
        {/* a little stronger than the bars, since it's so small */}
        <Box component="span" aria-hidden sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color, opacity: 0.4 }} />
        {label}
      </Typography>
    ))}
    <Typography variant="caption" sx={{ ml: { md: "auto" }, color: "text.secondary" }}>
      {granularity === "week" && "A week shows its busiest day. "}
      Other active projects count too.
    </Typography>
  </Box>
);

export default WorkloadNotes;
