import { Link as RouterLink } from "react-router-dom";
import { Box, Chip, Tab, Tabs } from "@mui/material";
import { hoverTransition } from "../../../theme/motion";

// the room the hover pill takes past each side of a tab's label
const PILL_OUT = 8;

// one tab: an 18px icon and the label in the same quiet gray; hovering lays a soft pill behind both, and the selected
// tab turns its label to ink and its icon blue over the underline. The weight never changes, so nothing shifts.
// A tab has no side padding (the tabs are spaced by a gap), so the underline is exactly as wide as the icon and
// label, and the first icon sits on the page's left edge like the header above it.
const TAB_SX = {
  position: "relative",
  zIndex: 0, // its own layer, so the pill below can sit behind the label
  minHeight: 40,
  py: 1,
  minWidth: 0,
  px: 0,
  overflow: "visible",
  gap: 0.75,
  fontSize: 14,
  fontWeight: 500,
  color: "text.secondary",
  transition: hoverTransition("color"),
  "& .MuiTab-icon": { m: 0, fontSize: 18, transition: hoverTransition("color") },
  // the hover pill reaches a little past the label, clear of the underline
  "&::before": {
    content: '""',
    position: "absolute",
    zIndex: -1,
    inset: `5px -${PILL_OUT}px`,
    borderRadius: 2,
    bgcolor: "action.hover",
    opacity: 0,
    transition: hoverTransition("opacity"),
    pointerEvents: "none",
  },
  "&:hover": { color: "text.primary", "&::before": { opacity: 1 } },
  "&.Mui-selected": { color: "text.primary", "& .MuiTab-icon": { color: "primary.main" } },
  // keyboard focus rings the pill, not the whole column
  "&.Mui-focusVisible::before": { opacity: 1, boxShadow: (theme) => `inset 0 0 0 2px ${theme.palette.primary.main}` },
};

// Overview / Chat / Backlog / Board / Sprints / Reports / Files / Settings. Each tab is a link to its own url,
// so the browser's back button and a refresh keep the tab. `tabs` come from tabsFor(template),
// `pathFor(id)` builds a tab's url.
const ProjectTabs = ({ value, tabs, pathFor, chatUnread = 0 }) => {
  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2.5 }}>
      <Tabs
        value={value}
        variant="scrollable"
        scrollButtons={false}
        sx={{
          minHeight: 40,
          // the strip reaches PILL_OUT past the page edge on both sides and pads it back, so the first and last
          // pills aren't cut off by the scroller while the labels stay on the edge
          mx: `-${PILL_OUT}px`,
          // MUI v9 calls the row of tabs `list` (it was `flexContainer`)
          "& .MuiTabs-list": { gap: { xs: 2.5, sm: 3.5 }, px: `${PILL_OUT}px` },
          "& .MuiTabs-indicator": { height: 2, borderRadius: "2px 2px 0 0" },
        }}
      >
        {tabs.map(({ id, label, Icon }) => (
          <Tab
            key={id}
            value={id}
            label={id === "chat" && chatUnread > 0
              ? <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>{label}<Chip size="small" color="primary" label={chatUnread > 99 ? "99+" : chatUnread} /></Box>
              : label}
            component={RouterLink}
            to={pathFor(id)}
            icon={<Icon />}
            iconPosition="start"
            disableRipple
            sx={TAB_SX}
          />
        ))}
      </Tabs>
    </Box>
  );
};

export default ProjectTabs;
