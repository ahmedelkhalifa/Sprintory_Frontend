import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@mui/material/styles";
import {
  AppBar, Box, Divider, Drawer, IconButton,
  List, ListItemButton, ListItemIcon, ListItemText,
  Menu, MenuItem, Toolbar, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import {
  HomeOutlined, FolderOpenOutlined, HistoryOutlined, GroupOutlined, SettingsOutlined,
  HelpOutlineOutlined, LogoutOutlined, MenuRounded, MenuOpenRounded, ChatBubbleOutlineOutlined,
} from "@mui/icons-material";
import Logo from "../general/Logo";
import GlobalSearch from "../search/GlobalSearch";
import { useAuth } from "../../context/AuthContext";
import { useWorkspaces } from "../../context/WorkspaceContext";
import UndoDeleteProvider from "../../context/UndoDeleteProvider";
import AskRin from "../assistant/rin/AskRin";
import UserAvatar from "../general/UserAvatar";
import { HOW_TO_USE_PATH } from "../../utils/landing";
import { isWorkspaceAdmin, workspacePath } from "../../utils/workspace";
import { HEADER_HEIGHT, SHELL_EASE, SIDEBAR_RAIL_WIDTH, SIDEBAR_WIDTH, TOP_BAR_BUTTON_SX } from "../../theme/layout";
import { hoverTransition, pressable } from "../../theme/motion";
import NotificationBell from "./NotificationBell";
import ColorModeToggle from "./ColorModeToggle";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

const NAV_ID = "app-sidebar";
// the desktop sidebar's open / collapsed state survives reloads
const COLLAPSED_KEY = "sidebarCollapsed";

// the current workspace's overview, see linkTo below
const HOME_ITEM = { label: "Home", home: true, icon: <HomeOutlined /> };

// workspace pages live under /workspaces/:slug, see linkTo below
const WORKSPACE_ITEMS = [
  { label: "Projects", workspacePath: "projects", icon: <FolderOpenOutlined /> },
  { label: "Chats", workspacePath: "chats", icon: <ChatBubbleOutlineOutlined /> },
  { label: "Teams", workspacePath: "teams", icon: <GroupOutlined /> },
  // only workspace admins may read the log; the backend refuses everyone else anyway
  { label: "Audit log", workspacePath: "audit-log", icon: <HistoryOutlined />, adminOnly: true },
];

// the user's own settings, not the workspace's: pinned to the bottom of the sidebar
const SETTINGS_ITEM = { label: "Settings", to: "/settings", icon: <SettingsOutlined /> };

// storage can be blocked (private mode, site data off): the sidebar then just starts open
const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
};

const saveCollapsed = (value) => {
  try {
    localStorage.setItem(COLLAPSED_KEY, String(value));
  } catch {
    // not remembered, nothing else to do
  }
};

// the sidebar's width change; reduced motion jumps straight to the new width
const widthMotion = {
  transition: `width 200ms ${SHELL_EASE}`,
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
};

// labels stay in the page (so links keep their names) and fade out when the sidebar collapses
const fadeSx = (hidden) => ({ opacity: hidden ? 0 : 1, transition: "opacity 150ms ease" });

// the light-gray sidebar beside the white work surface
const paperSx = {
  boxSizing: "border-box",
  bgcolor: "background.default",
  color: "text.primary",
  borderRight: 1,
  borderColor: "divider",
  overflowX: "hidden",
};

// quiet rows: a gray pill on hover; the selected one gets a neutral fill, dark text and a blue icon, like the
// project tabs (sidebar only: the theme's blue MuiListItemButton selection stays for other lists).
// rows 36 tall and 4px apart, one rhythm in both modes. The icon's centre stays at 32px (the middle of the rail),
// so nothing moves on collapse: expanded, list 8 + padding 13 + half the 22px icon; in the rail the row narrows
// to a 40px near-square pill around the icon (list 8 + margin 4 + padding 9 + 11)
const itemSx = (rail) => ({
  borderRadius: 2,
  minHeight: 36,
  py: 0.5,
  mx: rail ? "4px" : 0,
  px: rail ? "9px" : "13px",
  color: "text.secondary",
  whiteSpace: "nowrap",
  ...pressable(0.98, hoverTransition("background-color", "color")),
  "& .MuiSvgIcon-root": { fontSize: 22 },
  "&:hover": { bgcolor: "action.hover", color: "text.primary" },
  "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
    bgcolor: "action.selected",
    color: "text.primary",
  },
  "&.Mui-selected .MuiListItemIcon-root": { color: "primary.main" },
});

const listSx = { px: 1, py: 0, display: "flex", flexDirection: "column", gap: 0.5 };

// the backend sends firstName/lastName, the dev fake user only has name
const displayName = (user) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || user?.email || "";

// app layout for logged-in pages: navy top bar + sidebar, page content in <Outlet />
// desktop: a permanent sidebar that collapses to an icon rail; mobile: it opens over the page from the menu button
const AppShell = () => {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [userMenuAnchor, setUserMenuAnchor] = useState(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { current } = useWorkspaces();
  const name = displayName(user);
  // UserAvatar takes a member response; the same id gives the same color as in the project's member lists
  const avatarUser = { userId: user?.id ?? user?.userId, firstName: name, email: user?.email };
  const sidebarWidth = collapsed ? SIDEBAR_RAIL_WIDTH : SIDEBAR_WIDTH;

  const toggleSidebar = () => {
    if (!desktop) {
      setMobileOpen(true);
      return;
    }
    setCollapsed((prev) => {
      saveCollapsed(!prev);
      return !prev;
    });
  };

  const handleLogout = async () => {
    setUserMenuAnchor(null);
    try {
      await logout();
    } catch {
      // the user is cleared anyway, nothing else to do
    }
    navigate("/login", { replace: true });
  };

  // exact match or a sub-page, so "/projects-x" doesn't highlight "/projects"
  const isSelected = (to) => pathname === to || pathname.startsWith(`${to}/`);

  // the admin-only entries need a current workspace whose role says admin
  const workspaceItems = WORKSPACE_ITEMS.filter((item) => !item.adminOnly || isWorkspaceAdmin(current));

  // without a current workspace, Home and the workspace pages send the user to pick one first
  const linkTo = (item) => {
    if (!item.home && !item.workspacePath) return item.to;
    if (!current) return "/workspaces";
    return item.home ? workspacePath(current) : `${workspacePath(current)}/${item.workspacePath}`;
  };
  const isItemSelected = (item) => {
    // Home is the overview itself only: every workspace page sits under it, and has its own entry or none
    if (item.home) return pathname === linkTo(item);
    return item.workspacePath ? Boolean(current) && isSelected(linkTo(item)) : isSelected(item.to);
  };

  const navItem = (item, rail) => (
    <Tooltip key={item.label} title={rail ? item.label : ""} placement="right">
      <ListItemButton
        component={NavLink}
        to={linkTo(item)}
        // NavLink's own "active" would also match every page under the overview
        end={Boolean(item.home)}
        selected={isItemSelected(item)}
        onClick={() => setMobileOpen(false)}
        sx={itemSx(rail)}
      >
        <ListItemIcon sx={{ minWidth: 34, color: "inherit" }}>{item.icon}</ListItemIcon>
        <ListItemText
          primary={item.label}
          slotProps={{ primary: { fontSize: 14, fontWeight: 500 } }}
          sx={{ my: 0, ...fadeSx(rail) }}
        />
      </ListItemButton>
    </Tooltip>
  );

  // rail: the collapsed desktop sidebar (icons, tooltips, the workspace badge only).
  // the Drawer's paper is a flex column, so the spacer pushes Settings to the bottom
  const drawerContent = (rail) => (
    <>
      <Box sx={{ px: 1, pt: 1.5, pb: 0.5 }}>
        <WorkspaceSwitcher compact={rail} />
      </Box>
      <List sx={listSx}>{navItem(HOME_ITEM, rail)}</List>
      {/* a hairline between Home and the workspace pages, inset to the icons' edges: a short dash in the rail,
          a line in the open sidebar, and it follows the width change without a jump */}
      <Box aria-hidden sx={{ px: "21px", py: 1 }}>
        <Box sx={{ height: "1px", bgcolor: "divider" }} />
      </Box>
      <List sx={listSx} aria-label="Workspace">
        {workspaceItems.map((item) => navItem(item, rail))}
      </List>
      <Box sx={{ flexGrow: 1 }} />
      <List sx={{ ...listSx, pt: 2, pb: 1.5 }}>{navItem(SETTINGS_ITEM, rail)}</List>
    </>
  );

  return (
    // the white work surface; the sidebar beside it is the light gray (background.default)
    <Box sx={{ display: "flex", minHeight: "100dvh", bgcolor: "background.paper" }}>
      {/* full-width white bar above the sidebar, a hairline under it; it keeps the default appBar z-index
          so slide-in drawers (team form, task details, mobile nav) still open over it */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{ bgcolor: "topBar.background", color: "topBar.text", borderBottom: 1, borderColor: "divider" }}
      >
        {/* "&&" beats the Toolbar's own taller min-height on wider screens */}
        {/* pl 15px + half the 34px menu button puts its centre at 32px, over the rail's icons */}
        <Toolbar sx={{ height: HEADER_HEIGHT, "&&": { minHeight: HEADER_HEIGHT, pl: "15px", pr: { xs: 1, sm: 2 } }, gap: 1 }}>
          {/* sits over the rail's icons, so the sidebar seems to fold into the button */}
          <IconButton
            onClick={toggleSidebar}
            color="inherit"
            aria-label={desktop ? (collapsed ? "Expand sidebar" : "Collapse sidebar") : "Open menu"}
            aria-controls={NAV_ID}
            aria-expanded={desktop ? !collapsed : mobileOpen}
            sx={TOP_BAR_BUTTON_SX}
          >
            {desktop && !collapsed ? <MenuOpenRounded /> : <MenuRounded />}
          </IconButton>

          {/* quieter than the page's own title, so the bar frames the page instead of competing with it */}
          <Box sx={{ display: { xs: "none", sm: "flex" }, mr: { sm: 1.5, md: 3.5 } }}>
            <Logo size={17} weight={600} mark={false} />
          </Box>

          <GlobalSearch />

          <Box sx={{ flexGrow: 1 }} />

          <ColorModeToggle />
          <NotificationBell />

          {/* only the user's own avatar, in their own color, set a little apart from the icon buttons; name, email
              and Log out are in the menu. A round button, so the hover shows as a soft ring around the avatar */}
          <IconButton
            onClick={(e) => setUserMenuAnchor(e.currentTarget)}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={Boolean(userMenuAnchor)}
            sx={{ ...TOP_BAR_BUTTON_SX, width: 40, height: 40, borderRadius: "50%", ml: 1 }}
          >
            <UserAvatar user={avatarUser} size={32} sx={{ fontSize: 13 }} />
          </IconButton>
          <Menu
            anchorEl={userMenuAnchor}
            open={Boolean(userMenuAnchor)}
            onClose={() => setUserMenuAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { mt: 1, minWidth: 220 } } }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography sx={{ fontWeight: 600 }}>{name}</Typography>
              {user?.email && (
                <Typography variant="body2" color="text.secondary">
                  {user.email}
                </Typography>
              )}
            </Box>
            <Divider />
            {/* the videos and the guide, a page outside the app: a new tab keeps the work open beside it */}
            <MenuItem
              component="a"
              href={HOW_TO_USE_PATH}
              target="_blank"
              rel="noopener"
              onClick={() => setUserMenuAnchor(null)}
            >
              <ListItemIcon>
                <HelpOutlineOutlined fontSize="small" />
              </ListItemIcon>
              How to use
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <LogoutOutlined fontSize="small" />
              </ListItemIcon>
              Log out
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        id={NAV_ID}
        aria-label="Main"
        sx={{ width: { md: sidebarWidth }, flexShrink: { md: 0 }, ...widthMotion }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: "block", md: "none" }, "& .MuiDrawer-paper": { ...paperSx, width: SIDEBAR_WIDTH } }}
        >
          {/* opens over the top bar, so it shows the logo itself, exactly where the bar has it
              (15px padding + the 34px menu button + the 8px gap) */}
          <Box sx={{ display: "flex", alignItems: "center", pl: "57px", height: HEADER_HEIGHT, flexShrink: 0 }}>
            <Logo size={17} weight={600} mark={false} />
          </Box>
          {drawerContent(false)}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: "none", md: "block" },
            "& .MuiDrawer-paper": {
              ...paperSx,
              ...widthMotion,
              width: sidebarWidth,
              // below the top bar, which covers its top HEADER_HEIGHT
              pt: `${HEADER_HEIGHT}px`,
              zIndex: (t) => t.zIndex.appBar - 1,
            },
          }}
        >
          {drawerContent(collapsed)}
        </Drawer>
      </Box>

      <Box sx={{ flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* keeps the page out from under the fixed top bar */}
        <Box sx={{ height: HEADER_HEIGHT, flexShrink: 0 }} />
        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 } }}>
          {/* above the pages, so a task's Undo survives leaving the page it was deleted on */}
          <UndoDeleteProvider>
            <Outlet />
          </UndoDeleteProvider>
        </Box>
        {/* Rin, the assistant, a click away on every workspace page */}
        <AskRin />
      </Box>
    </Box>
  );
};

export default AppShell;
