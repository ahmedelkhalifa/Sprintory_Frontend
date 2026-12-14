import { Box, Tooltip, Typography } from "@mui/material";

// small gray facts with dots between them, where { text, warn, hint } is an amber one with a tooltip. Each fact brings
// the dot before it; the first one's, and any at the start of a new line, is cut off at the edge
const Facts = ({ facts, variant = "body2" }) => (
  <Box sx={{ overflow: "hidden" }}>
    <Typography
      variant={variant}
      component="div"
      sx={{ ml: -2, display: "flex", flexWrap: "wrap", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}
    >
      {facts.map((fact) => {
        const { text, warn, hint = "" } = typeof fact === "string" ? { text: fact } : fact;
        return (
          <Box key={text} sx={{ display: "flex" }}>
            <Box component="span" aria-hidden sx={{ width: 16, textAlign: "center", color: "text.disabled" }}>
              ·
            </Box>
            <Tooltip title={hint}>
              <Box component="span" sx={{ color: warn ? "warning.main" : "inherit" }}>
                {text}
              </Box>
            </Tooltip>
          </Box>
        );
      })}
    </Typography>
  </Box>
);

export default Facts;
