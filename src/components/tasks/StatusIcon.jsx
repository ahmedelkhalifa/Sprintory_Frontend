import { Box } from "@mui/material";

// the filled part of the circle, from 12 o'clock clockwise, in a 16×16 box
const R = 4.5;
const sector = (fill) => {
  const angle = fill * 2 * Math.PI;
  const x = 8 + R * Math.sin(angle);
  const y = 8 - R * Math.cos(angle);
  return `M8 8 L8 ${8 - R} A${R} ${R} 0 ${fill > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
};

// A status as a circle that fills up as the work moves right on the board (`fill` from statusFill: 0 to do, 1/2
// and up in progress, 1 done), in the stage's color (`tone`). The ring's inside ("status-disc") is see-through, so
// a filled status button can give it a background.
const StatusIcon = ({ fill, tone, size = 14 }) => (
  <Box
    component="svg"
    viewBox="0 0 16 16"
    aria-hidden
    sx={{ width: size, height: size, flexShrink: 0, color: tone, display: "block" }}
  >
    <circle className="status-disc" cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
    {fill >= 1 ? (
      <circle cx="8" cy="8" r={R} fill="currentColor" />
    ) : (
      fill > 0 && <path d={sector(fill)} fill="currentColor" />
    )}
  </Box>
);

export default StatusIcon;
