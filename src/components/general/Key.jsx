import { Box } from "@mui/material";

// a keyboard key cap for shortcut hints (the editor's "Ctrl ↵", the search's "Ctrl K"): a hairline with a
// slightly thicker bottom edge, so it reads as a key without a fill
const Key = ({ children }) => (
  <Box
    component="kbd"
    sx={{
      px: 0.5,
      minWidth: 18,
      textAlign: "center",
      borderRadius: "4px",
      border: 1,
      borderColor: "divider",
      borderBottomWidth: 2,
      bgcolor: "background.paper",
      color: "text.secondary",
      fontFamily: "inherit",
      fontSize: 11,
      lineHeight: "16px",
    }}
  >
    {children}
  </Box>
);

export default Key;
