import { Box } from "@mui/material";

const SIZES = {
  small: { height: 22, px: 1, fontSize: 12 },
  medium: { height: 26, px: 1.25, fontSize: 13 },
};

// The quiet chip (the taste skill's status chip): a hairline, a faint neutral fill, the words in the text color, and
// color only on the small dot in front, for a state that means something (`tone`: a project's health, a milestone
// that is overdue or reached). Without `tone` there is no dot: a plain value such as a stakeholder's "High". The words
// always say it, so it never relies on color alone.
const QuietChip = ({ tone, size = "small", children }) => (
  <Box
    component="span"
    sx={{
      ...SIZES[size],
      display: "inline-flex",
      alignItems: "center",
      gap: 0.75,
      flexShrink: 0,
      borderRadius: 999,
      border: 1,
      borderColor: "divider",
      bgcolor: "action.hover",
      color: "text.primary",
      fontWeight: 500,
      lineHeight: 1,
      whiteSpace: "nowrap",
      fontVariantNumeric: "tabular-nums",
    }}
  >
    {tone && <Box component="span" aria-hidden="true" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: tone, flexShrink: 0 }} />}
    {children}
  </Box>
);

export default QuietChip;
