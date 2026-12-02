import { Chip } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

// read a palette color from its path, e.g. "success.main" -> theme.palette.success.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// A task's label in its Details, like the target design's tags: a soft pill in the label's own color (labelTone),
// the text as typed, and a small × to remove it (`onDelete`, left out when read-only).
const LabelChip = ({ label, tone, onDelete }) => (
  <Chip
    label={label}
    onDelete={onDelete}
    deleteIcon={<CloseRoundedIcon />}
    slotProps={{ deleteIcon: { "aria-label": `Remove the label ${label}` } }}
    sx={(theme) => {
      const color = paletteColor(theme, tone);
      return {
        height: 26,
        borderRadius: 13,
        fontWeight: 600,
        color: color,
        bgcolor: alpha(color, 0.12),
        border: 1,
        borderColor: alpha(color, 0.24),
        "& .MuiChip-label": { px: 1.25 },
        "& .MuiChip-deleteIcon": {
          fontSize: 15,
          ml: -0.5,
          mr: 0.75,
          color: color,
          opacity: 0.6,
          transition: "opacity 120ms ease",
          "&:hover": { color: color, opacity: 1 },
        },
      };
    }}
  />
);

export default LabelChip;
