import { Box, Typography } from "@mui/material";
import { CARD_PX } from "./cardLayout";

// The Overview's one empty state: left-aligned on the card's text edge like everything else in it, the fact in the
// text color and an optional hint under it in the muted color. `pt` is larger under a tab bar (no section title above).
const OverviewEmpty = ({ title, hint, pt = 1 }) => (
  <Box sx={{ px: CARD_PX, pt, pb: 3 }}>
    <Typography variant="body2" sx={{ fontWeight: 500 }}>
      {title}
    </Typography>
    {hint && (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: "60ch" }}>
        {hint}
      </Typography>
    )}
  </Box>
);

export default OverviewEmpty;
