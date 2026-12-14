import { Box } from "@mui/material";
import { alpha } from "@mui/material/styles";
import QuietChip from "../general/QuietChip";

// read a palette color from its path, e.g. "error.main" -> theme.palette.error.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

const SIZES = {
  small: { height: 22, px: 1, typography: "caption" },
  medium: { height: 28, px: 1.5, typography: "body2" },
};

// A rounded pill in one theme color on a light tint of the same color (so it works in light and dark mode), with an
// optional dot in front: the health label ("● At risk") and the Project health counts ("1 late"). PMP-184.
// `quiet` (the Overview): the shared QuietChip, the words in the text color and the color only on the dot (always
// shown), like the Overview's milestone states.
const HealthPill = ({ tone, dot = false, size = "small", quiet = false, children }) =>
  quiet ? (
    <QuietChip tone={tone} size={size}>
      {children}
    </QuietChip>
  ) : (
    <Box
      component="span"
      sx={(theme) => ({
        ...SIZES[size],
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        flexShrink: 0,
        borderRadius: 999,
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: "nowrap",
        color: tone,
        bgcolor: alpha(paletteColor(theme, tone), 0.12),
      })}
    >
      {dot && (
        <Box component="span" aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "currentColor" }} />
      )}
      {children}
    </Box>
  );

export default HealthPill;
