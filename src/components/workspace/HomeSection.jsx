import { Box, Typography } from "@mui/material";

// One section of the home page, right on the page (no card): its heading and what goes with it on the right, then the
// content. Its width is the rows' container, so they follow the column, not the screen.
const HomeSection = ({ id, title, action, sx, children }) => (
  <Box component="section" aria-labelledby={id} sx={{ minWidth: 0, containerType: "inline-size", ...sx }}>
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, minHeight: 28, mb: 0.5 }}>
      <Typography id={id} variant="h6" component="h2">
        {title}
      </Typography>
      {action}
    </Box>
    {children}
  </Box>
);

export default HomeSection;
