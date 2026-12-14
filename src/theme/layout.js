// sizes of the app shell (AppShell), shared with pages that fill the screen below the top bar
export const HEADER_HEIGHT = 56;
export const SIDEBAR_WIDTH = 240;
// the collapsed sidebar: icons only
export const SIDEBAR_RAIL_WIDTH = 64;

// widest a page's content gets; below it, content fills the space (and grows when the sidebar collapses)
export const PAGE_MAX_WIDTH = 1600;

// One family of corners, smaller the deeper a thing sits; the theme gives them to MUI's components, so pages rarely
// set their own. In `sx` the same steps are borderRadius 1 (4px, a mark or a row inside a menu), 1.5 (control),
// 2 (panel) and 3 (card), from the theme's 4px unit.
// cards (flat and outlined Papers, Cards) and dialogs; a drawer is part of the screen's edge and stays square
export const CARD_RADIUS = "12px";
// what sits in a card or floats: alerts, boxes and drop areas, menus, dropdowns, popovers
export const PANEL_RADIUS = "8px";
// buttons, fields, toggles, tooltips, rows in a list, small cards in a column
export const CONTROL_RADIUS = "6px";
// chips, counts and progress bars
export const PILL_RADIUS = "999px";

// the top bar's icon buttons (menu, search on phones, the bell, the account): 34px rounded squares with 20px icons
// and the same gray hover pill as the sidebar rows (the theme's IconButton already presses)
export const TOP_BAR_BUTTON_SX = {
  width: 34,
  height: 34,
  p: 0,
  borderRadius: 2,
  "& .MuiSvgIcon-root": { fontSize: 20 },
  "&:hover, &[aria-expanded='true']": { bgcolor: "action.hover" },
};

// strong ease-out for the app's motion (the sidebar opening and closing, menus opening)
export const SHELL_EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
