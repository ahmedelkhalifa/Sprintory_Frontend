import { Chip } from "@mui/material";
import { alpha } from "@mui/material/styles";

// read a palette color from its path, e.g. "success.main" -> theme.palette.success.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// Small label in one theme color. Two looks:
// - the lozenge (default): uppercase text in the color on a light tint of it, the way Jira marks a task's status,
//   a label or a template;
// - `tag`: the state of a thing (a sprint, project, milestone, retro, ...): "Active" in sentence case, in the color,
//   inside a hairline border, with no tint, so it reads as a label next to a name rather than a sticker.
// An optional `icon` (e.g. a lock for "Read-only") sits before the label in the same color.
const ToneChip = ({ label, tone = "text.secondary", tag = false, icon }) => {
  return (
    <Chip
      size="small"
      label={label}
      icon={icon}
      sx={(theme) =>
        tag
          ? {
              height: 22,
              borderRadius: 1,
              fontSize: 12,
              fontWeight: 600,
              color: tone,
              bgcolor: "transparent",
              border: 1,
              borderColor: "divider",
              "& .MuiChip-label": { px: 0.75 },
              "& .MuiChip-icon": { color: "inherit", fontSize: 14, ml: 0.75, mr: -0.5 },
            }
          : {
              height: 20,
              borderRadius: 1,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.02em",
              textTransform: "uppercase",
              color: tone,
              bgcolor: alpha(paletteColor(theme, tone), 0.12),
              "& .MuiChip-label": { px: 0.75 },
            }
      }
    />
  );
};

export default ToneChip;
