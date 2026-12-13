import { Box, Typography } from "@mui/material";

// The heading of a part of the retro's page (a column, the actions), like a Board column's: its name, how many it has
// and a control on the right, over a line. The parts sit open on the page, with no box around them.
const RetroHeading = ({ title, count, action }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 40, py: 0.5, boxSizing: "border-box", mb: 1.5, borderBottom: 1, borderColor: "divider" }}>
    <Typography component="h3" sx={{ fontSize: 14, fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
      {title}
    </Typography>
    <Typography variant="body2" sx={{ flexGrow: 1, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
      {count > 0 && count}
    </Typography>
    {action}
  </Box>
);

export default RetroHeading;
