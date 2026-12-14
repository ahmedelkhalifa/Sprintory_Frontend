import { useState } from "react";
import { Box, Button, Popover, Typography } from "@mui/material";

// A count on a toolbar ("6 conflicts" on the Timeline, "2 over 100%" on the Workload page) that opens its list, so the
// list takes no room from the chart. `height` is the toolbar's.
// `hint` says what the list is for; `children(close)` draws the rows and may close it when one is picked. It isn't
// there at all without anything to list, so the caller renders it only then
const ToolbarList = ({ icon, label, hint, width = 400, height = 40, children }) => {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        startIcon={icon}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        sx={{ height, fontWeight: 600 }}
      >
        {label}
      </Button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": label,
            sx: { mt: 0.75, width, maxWidth: "calc(100vw - 32px)", maxHeight: 420, display: "flex", flexDirection: "column" },
          },
        }}
      >
        <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
          <Typography variant="subtitle1" component="h2">
            {label}
          </Typography>
          <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
            {hint}
          </Typography>
        </Box>
        <Box component="ul" sx={{ m: 0, p: 0, pb: 0.5, listStyle: "none", overflowY: "auto", scrollbarWidth: "thin" }}>
          {children(close)}
        </Box>
      </Popover>
    </>
  );
};

export default ToolbarList;
