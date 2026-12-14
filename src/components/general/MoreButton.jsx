import { IconButton, Tooltip } from "@mui/material";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { hoverTransition, pressable } from "../../theme/motion";

// The "⋯" button that opens a menu, beside other buttons: the neutral outlined button's hairline and as tall as they are.
// `label` names what the menu is about; a window opened from the menu goes back into this button (ZoomFromTrigger).
const MoreButton = ({ label, open, onClick }) => (
  <Tooltip title="More actions">
    <IconButton
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={onClick}
      sx={{
        width: 34,
        p: 0,
        alignSelf: "stretch",
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        color: "text.secondary",
        ...pressable(0.92, hoverTransition("background-color", "border-color", "color")),
        "&:hover": { bgcolor: "action.hover", borderColor: "text.disabled", color: "text.primary" },
      }}
    >
      <MoreHorizIcon fontSize="small" />
    </IconButton>
  </Tooltip>
);

export default MoreButton;
