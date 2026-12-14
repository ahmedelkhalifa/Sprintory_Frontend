import { Box, Typography } from "@mui/material";

// A state as a small dot and its word in one color (`tone`), the quietest way to show one next to a title. `hollow`:
// not started yet.
const DotLabel = ({ label, tone, hollow = false }) => (
  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: tone }}>
    <Box
      aria-hidden
      sx={{
        width: 7,
        height: 7,
        flexShrink: 0,
        borderRadius: "50%",
        ...(hollow ? { boxShadow: "inset 0 0 0 1.5px currentColor" } : { bgcolor: "currentColor" }),
      }}
    />
    <Typography variant="body2" sx={{ color: "inherit", fontWeight: 500 }}>
      {label}
    </Typography>
  </Box>
);

export default DotLabel;
