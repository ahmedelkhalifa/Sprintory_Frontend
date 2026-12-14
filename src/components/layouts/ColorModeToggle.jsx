import { IconButton, Tooltip } from "@mui/material";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import { useColorMode } from "../../context/ColorModeContext";
import { TOP_BAR_BUTTON_SX } from "../../theme/layout";

// The top bar's light / dark switch: one click flips the theme the page shows now. It saves an explicit choice, so
// "System" (following the OS) is only picked in Settings → Appearance.
const ColorModeToggle = () => {
  const { resolvedMode, setMode } = useColorMode();
  const dark = resolvedMode === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" aria-label={label} onClick={() => setMode(dark ? "light" : "dark")} sx={TOP_BAR_BUTTON_SX}>
        {/* the icon shows where the click goes */}
        {dark ? <LightModeOutlined /> : <DarkModeOutlined />}
      </IconButton>
    </Tooltip>
  );
};

export default ColorModeToggle;
