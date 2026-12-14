import { alpha } from "@mui/material/styles";

// The fill of a bar on the Workload table, from the server's level: blue up to 80%, deeper the fuller the person is,
// so who has room shows before any number is read; amber for near full, red over 100%. Stronger on the dark page.
export const loadTint = (theme, { level, total }) => {
  const strength = theme.palette.mode === "dark" ? 1.6 : 1;
  if (level === "OVERALLOCATED") return alpha(theme.palette.error.main, 0.08 * strength);
  if (level === "NEAR_FULL") return alpha(theme.palette.warning.main, 0.11 * strength);
  return alpha(theme.palette.primary.main, (0.04 + total * 0.0019) * strength);
};
