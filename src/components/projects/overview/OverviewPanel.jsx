import { Paper } from "@mui/material";

// The Overview's box (the taste skill's quiet app panel): 12px corners, a hairline and no shadow at rest (the taste
// rule: a blurred shadow only on hover of a linked card, and these aren't links). It holds one or more
// OverviewSections (each a <section>), with a full-width hairline between them, so related parts share one box
// instead of one each.
const OverviewPanel = ({ children, sx }) => (
  <Paper
    elevation={0}
    sx={{
      border: 1,
      borderColor: "divider",
      borderRadius: 4, // 4 x the theme's 3px = 12px
      boxShadow: "none",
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
