import { Paper } from "@mui/material";

// The Overview's box: one of the app's cards (the theme's 12px corners, a hairline). It holds one or more
// OverviewSections (each a <section>), with a full-width hairline between them, so related parts share one box
// instead of one each.
const OverviewPanel = ({ children, sx }) => (
  <Paper
    elevation={0}
    sx={{
      border: 1,
      borderColor: "divider",
      overflow: "hidden",
      // only between the sections: a section's snackbar (rendered in place) never gets the line
      "& > section + section": { borderTop: 1, borderColor: "divider" },
      ...sx,
    }}
  >
    {children}
  </Paper>
);

export default OverviewPanel;
