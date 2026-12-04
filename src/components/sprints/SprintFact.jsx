import { Box, Typography } from "@mui/material";

// one fact about a sprint (a <dl> entry): a small label, the value (gray when there's none), an optional note.
// Used by the Sprints tab's current sprint and an ended sprint's page.
const SprintFact = ({ label, value, note, tone = "text.primary", noteTone = tone, muted = false }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography component="dt" variant="caption" color="text.secondary" sx={{ display: "block" }}>
      {label}
    </Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, mt: 0.25, fontWeight: 600, color: muted ? "text.secondary" : tone }}>
      {value}
    </Typography>
    {note && (
      <Typography component="dd" variant="caption" sx={{ m: 0, display: "block", color: noteTone }}>
        {note}
      </Typography>
    )}
  </Box>
);

export default SprintFact;
