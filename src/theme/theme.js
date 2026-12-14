import { createTheme, keyframes } from "@mui/material/styles";
import Fade from "@mui/material/Fade";
import { CARD_RADIUS, CONTROL_RADIUS, PANEL_RADIUS, PILL_RADIUS, SHELL_EASE } from "./layout";
import ZoomFromTrigger from "./ZoomFromTrigger";
import RiseIn from "./RiseIn";
import { DIALOG_EXIT_MS, EASE_IN_OUT, SHEET_EXIT_MS, SNACKBAR_EXIT_MS, SPRING, hoverTransition, pressable } from "./motion";

// menus open from just under full size (MUI's Grow starts at 75%, which reads as a zoom); the scale's origin
// is the trigger, which Popover sets on the paper. The fade comes from the Fade transition, also on close.
const popIn = keyframes`
  from { transform: scale(0.95); }
  to { transform: none; }
`;
const POPOVER_MOTION = {
  defaultProps: { slots: { transition: Fade }, transitionDuration: { enter: 180, exit: 120 } },
  paper: {
    borderRadius: PANEL_RADIUS,
    "@media (prefers-reduced-motion: no-preference)": { animation: `${popIn} 180ms ${SHELL_EASE}` },
  },
};

// a choice in a menu or dropdown: the highlight is a small rounded row set 4px in, so its corners follow the menu's
// (8px - 4px); the text stays where it was
const MENU_ROW = { margin: "0 4px", paddingLeft: 12, paddingRight: 12, borderRadius: 4 };

// The visual language is the category standard (Jira-like), see PRODUCT.md and DESIGN.md: a white work surface,
// a light-gray sidebar, hairline borders, one family of round corners (layout.js), and one blue for actions, links, focus and selection.

// avatar backgrounds (white initials on them), the same in both modes so a person keeps their color;
// each is at least 4.5:1 against white
const AVATAR = { blue: "#0055CC", navy: "#09326C", green: "#216E4E", amber: "#A54800", slate: "#44546F" };

// The colors of each mode. Components only use these tokens (never hex values), so they follow the mode.
const PALETTES = {
  light: {
    primary: {
      main: "#0C66E4", // the one blue: primary buttons, links, focus, selection
      dark: "#0055CC", // hover / pressed
      light: "#579DFF",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: "#626F86", // neutral gray: secondary elements, charts
    },
    success: {
      main: "#1F845A", // done, positive progress
    },
    info: {
      main: "#1D7AFC", // in progress
    },
    warning: {
      main: "#A54800", // allowed but worth a look
    },
    error: {
      main: "#C9372C", // refused, overdue, destructive
    },
    background: {
      default: "#F7F8F9", // light gray: the sidebar, inner fills (rows, chips) and the auth pages
      paper: "#FFFFFF", // white: the work surface, cards, dialogs, menus
    },
    text: {
      primary: "#172B4D",
      secondary: "#44546F",
      disabled: "#8590A2",
    },
    divider: "#DFE1E6", // hairlines

    // Custom colors MUI doesn't have built in
    navActive: {
      background: "#E9F2FF", // the selected navigation item only
      text: "#0C66E4", // strong blue text (selected item, role badges)
      hover: "#CCE0FF", // a selected item under the pointer
    },
    // was a blue tint for AI panels; now a neutral inner panel (the work surface has no tinted panels)
    ai: {
      background: "#F7F8F9",
      border: "#DFE1E6",
    },
    topBar: {
      background: "#FFFFFF", // the app's top bar, with a hairline under it
      text: "#44546F", // its icons
    },
    hero: {
      background: "#FFFFFF", // under the auth pages' picture (multiplied: white keeps it as is)
    },
    // a linked pull request's state on board cards and the task page (PMP-58), in GitHub's own colors
    pullRequest: {
      open: "#1A7F37",
      merged: "#8250DF",
      closed: "#626F86",
    },
    // chart parts that need a hue of their own: To do beside Done (green) and In progress (blue) in the Progress
    // report, where gray didn't show; checked to stay apart from both for color-blind readers too
    chart: {
      todo: "#B38600",
      // one color per person in a chart (Progress → By assignee), used in this order: neighbours stay apart for
      // color-blind readers on the white card; a few are light, so the names always sit beside them in a table
      people: ["#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC", "#008A17", "#6A4CE2", "#EC4647"],
      // a sprint's outcome (Sprint report): what got done and what was carried over to the next sprint
      done: "#1F845A",
      carried: "#E9B45C",
    },
    // soft colored fills with a text color that reads on them: a sprint's state pill (Completed, Active, Cancelled),
    // the goal outcome and the Sprint report's links (Burndown blue, Velocity purple); neutral is the points pill and
    // a hovered row
    tint: {
      success: { background: "#DCFFF1", text: "#216E4E" },
      info: { background: "#E9F2FF", text: "#0055CC", hover: "#CCE0FF" },
      warning: { background: "#FFF7D6", text: "#A54800" },
      danger: { background: "#FFECEB", text: "#AE2E24" },
      discovery: { background: "#F3F0FF", text: "#5E4DB2", hover: "#DFD8FD" },
      neutral: { background: "#F1F2F4", hover: "#F7F8F9" },
    },
    avatar: AVATAR,
  },

  dark: {
    // a lighter blue with dark text on it: readable both as text on the dark page and as a button
    primary: {
      main: "#579DFF",
      dark: "#85B8FF", // hover goes lighter on a dark surface
      light: "#CCE0FF",
      contrastText: "#1D2125",
    },
    secondary: {
      main: "#8C9BAB",
    },
    success: {
      main: "#4BCE97",
    },
    info: {
      main: "#579DFF",
    },
    warning: {
      main: "#F38A3F",
    },
    error: {
      main: "#F87168",
    },
    background: {
      default: "#161A1D", // sidebar and inner fills sit a little darker than the page
      paper: "#1D2125",
    },
    text: {
      primary: "#C7D1DB",
      secondary: "#9FADBC",
      disabled: "#738496",
    },
    divider: "#38414A",

    navActive: {
      background: "#1C2B41",
      text: "#579DFF",
      hover: "#09326C",
    },
    ai: {
      background: "#22272B",
      border: "#38414A",
    },
    topBar: {
      background: "#1D2125",
      text: "#9FADBC",
    },
    hero: {
      background: "#1C2B41", // tints the auth pages' picture dark navy
    },
    pullRequest: {
      open: "#3FB950",
      merged: "#A371F7",
      closed: "#9FADBC",
    },
    chart: {
      todo: "#F5CD47",
      // the same eight hues stepped for the dark card, same order
      people: ["#338CED", "#E76624", "#00A888", "#D28E05", "#E24D8B", "#0AAC23", "#9887EF", "#EB6263"],
      done: "#2ABB7F",
      carried: "#E9B45C",
    },
    tint: {
      success: { background: "#164B35", text: "#7EE2B8" },
      info: { background: "#1C2B41", text: "#85B8FF", hover: "#09326C" },
      warning: { background: "#533F04", text: "#F5B84A" },
      danger: { background: "#5D1F1A", text: "#FD9891" },
      discovery: { background: "#2B273F", text: "#B8ACF6", hover: "#352C63" },
      neutral: { background: "#2C333A", hover: "#22272B" },
    },
    avatar: AVATAR,
  },
};

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// A shadow means "this floats, or you can pick it up"; a card at rest has only its hairline border
// (the one exception: a Board card, which keeps the soft one).
// soft: a clickable card under the pointer (theme.depth.soft, used by CARD_HOVER in motion.js);
// raised: small controls that stand out (a switch's knob); overlay: menus, popovers, dialogs, a dragged card
const DEPTH = {
  light: {
    raised: "0 1px 1px rgba(9, 30, 66, 0.25), 0 0 1px rgba(9, 30, 66, 0.31)",
    overlay: "0 8px 12px rgba(9, 30, 66, 0.15), 0 0 1px rgba(9, 30, 66, 0.31)",
    soft: "0 1px 2px rgba(9, 30, 66, 0.06), 0 4px 16px rgba(9, 30, 66, 0.06)",
  },
  dark: {
    raised: "0 1px 1px rgba(3, 4, 4, 0.5), 0 0 1px rgba(3, 4, 4, 0.5)",
    overlay: "0 0 0 1px #38414A, 0 8px 12px rgba(3, 4, 4, 0.36), 0 0 1px rgba(3, 4, 4, 0.5)",
    soft: "0 1px 2px rgba(3, 4, 4, 0.4), 0 4px 16px rgba(3, 4, 4, 0.3)",
  },
};

// the tooltip is the one inverted surface: dark ink in light mode, light ink in dark mode
const TOOLTIP = { light: "#172B4D", dark: "#B6C2CF" };

// the light / dark theme. `mode` is "light" or "dark" (ColorModeProvider picks it, "system" included)
export const createAppTheme = (mode) => {
  const depth = DEPTH[mode];
  // levels 0 and 1 (Paper's and Card's default) none, 2-7 raised, 8+ overlays
  const shadows = ["none", "none", ...Array(6).fill(depth.raised), ...Array(17).fill(depth.overlay)];

  return createTheme({
    palette: { mode, ...PALETTES[mode] },
    depth,

    typography: {
      fontFamily: FONT,
      fontSize: 14,
      // one product scale: page title, section title, body, meta; pages shouldn't need their own sizes or weights
      h1: { fontSize: 32, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-0.01em" },
      h2: { fontSize: 28, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-0.01em" },
      h3: { fontSize: 24, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.01em" },
      h4: { fontSize: 24, fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.01em" }, // page titles
      h5: { fontSize: 20, fontWeight: 600, lineHeight: 1.3 },
      h6: { fontSize: 16, fontWeight: 600, lineHeight: 1.35 }, // section titles
      subtitle1: { fontSize: 14, fontWeight: 600, lineHeight: 1.43 },
      subtitle2: { fontSize: 12, fontWeight: 600, lineHeight: 1.33 },
      body1: { fontSize: 14, lineHeight: 1.43 },
      body2: { fontSize: 13, lineHeight: 1.45 },
      caption: { fontSize: 12, lineHeight: 1.33 },
      overline: { fontSize: 11, fontWeight: 700, lineHeight: 1.45, letterSpacing: "0.06em" },
      button: { fontSize: 14, fontWeight: 500, textTransform: "none" },
    },

    shape: {
      borderRadius: 4, // the unit of sx's borderRadius: 1.5 is a control, 2 a panel, 3 a card (layout.js)
    },

    shadows,

    // Default styles for specific components, applied everywhere
    components: {
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          // the browser's own surfaces follow the palette too
          "::selection": { backgroundColor: theme.palette.navActive.hover, color: theme.palette.text.primary },
          body: { scrollbarColor: `${theme.palette.divider} transparent` },
          "input, textarea": { caretColor: theme.palette.primary.main },
        }),
      },
      // no ripples: a focus ring and a slight press instead
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: ({ theme }) => ({
            "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          }),
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ theme }) => ({
            minHeight: 32,
            borderRadius: CONTROL_RADIUS,
            padding: "4px 12px",
            whiteSpace: "nowrap",
            // a slight press, so a click feels answered; colors change on the app's one hover timing
            ...pressable(0.97, hoverTransition("background-color", "box-shadow", "border-color", "color")),
            // the default button: neutral, hairline border (primary stays the filled blue one)
            "&.MuiButton-outlined.MuiButton-colorPrimary, &.MuiButton-outlined.MuiButton-colorInherit": {
              color: theme.palette.text.primary,
              borderColor: theme.palette.divider,
              backgroundColor: theme.palette.background.paper,
              "&:hover": { backgroundColor: theme.palette.action.hover, borderColor: theme.palette.text.disabled },
            },
          }),
          sizeSmall: { minHeight: 28, padding: "2px 8px", fontSize: 13 },
          startIcon: { marginRight: 6 },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          // icons are small, so they press a little deeper than buttons
          root: { borderRadius: CONTROL_RADIUS, ...pressable(0.92) },
        },
      },
      MuiToggleButton: {
        styleOverrides: { root: { borderRadius: CONTROL_RADIUS, ...pressable(0.96) } },
      },
      MuiToggleButtonGroup: {
        styleOverrides: { root: { borderRadius: CONTROL_RADIUS } },
      },
      MuiSwitch: {
        styleOverrides: {
          // the knob is white on a white page: its edge is this shadow
          thumb: { boxShadow: depth.raised },
          // the knob slides with a spring instead of MUI's quick linear-ish step
          switchBase: {
            transition: `${hoverTransition("left")}, transform 300ms ${SPRING.easing}`,
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          // MUI lightens dark-mode paper with a gradient; the palette already sets each surface
          root: { backgroundImage: "none" },
        },
        // the app's cards are flat Papers (elevation 0) or outlined ones, with a hairline border and no shadow
        variants: [
          // one corner size for every card, so pages don't set their own; `square` is the shell's bar and sidebar
          {
            props: ({ elevation, variant, square }) => !square && (elevation === 0 || variant === "outlined"),
            style: { borderRadius: CARD_RADIUS },
          },
        ],
      },
      MuiAppBar: {
        styleOverrides: { root: { "&&": { boxShadow: "none" } } },
      },
      MuiDrawer: {
        // a drawer over the page (task drawer, Teams drawers, the phone menu) slides in like an iOS sheet: on the
        // spring, then back out faster; the backdrop fades on the same timing. Docked sidebars don't slide.
        defaultProps: {
          transitionDuration: { enter: SPRING.duration, exit: SHEET_EXIT_MS },
          // `appear`: a drawer that mounts already open (the Teams drawers) slides in too; MUI skips that by default
          slotProps: { transition: { appear: true, easing: { enter: SPRING.easing, exit: EASE_IN_OUT } } },
        },
        styleOverrides: {
          docked: { "& .MuiDrawer-paper": { boxShadow: "none" } },
          // reduced motion: no slide (Slide sets its transition inline), only the backdrop's fade
          modal: { "@media (prefers-reduced-motion: reduce)": { "& .MuiDrawer-paper": { transition: "none !important" } } },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 1 },
        styleOverrides: {
          root: ({ theme }) => ({ border: `1px solid ${theme.palette.divider}`, borderRadius: CARD_RADIUS }),
        },
      },
      MuiPopover: {
        // dropdowns open quickly and close faster
        defaultProps: POPOVER_MOTION.defaultProps,
        styleOverrides: { paper: POPOVER_MOTION.paper },
      },
      MuiMenu: {
        // set here too: Menu hands its own (empty) transition slot to Popover
        defaultProps: POPOVER_MOTION.defaultProps,
        styleOverrides: {
          paper: POPOVER_MOTION.paper,
          list: { paddingTop: 4, paddingBottom: 4 },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: { minHeight: 36, fontSize: 14, ...MENU_ROW },
        },
      },
      MuiAutocomplete: {
        // the same dropdown as a menu
        styleOverrides: {
          paper: { borderRadius: PANEL_RADIUS, boxShadow: depth.overlay },
          listbox: { paddingTop: 4, paddingBottom: 4, "& .MuiAutocomplete-option": MENU_ROW },
        },
      },
      MuiAccordion: {
        // MUI rounds only the first and last of a group and draws a line between them; here each one is a card
        styleOverrides: { root: { "&&": { borderRadius: CARD_RADIUS }, "&&::before": { display: "none" } } },
      },
      MuiPaginationItem: {
        styleOverrides: { rounded: { borderRadius: CONTROL_RADIUS } },
      },
      MuiTooltip: {
        // a short wait before the first one; MUI then shows the next ones straight away
        defaultProps: { enterDelay: 300, disableInteractive: true },
        styleOverrides: {
          tooltip: ({ theme }) => ({
            backgroundColor: TOOLTIP[mode],
            color: theme.palette.background.paper,
            fontSize: 12,
            fontWeight: 500,
            padding: "4px 8px",
            borderRadius: CONTROL_RADIUS,
          }),
        },
      },
      MuiChip: {
        styleOverrides: {
          // every chip is a pill
          root: {
            borderRadius: PILL_RADIUS,
            fontWeight: 500,
            "&.MuiChip-clickable": pressable(0.96, hoverTransition("background-color", "box-shadow")),
          },
          sizeSmall: { height: 22, fontSize: 12 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: CONTROL_RADIUS,
            backgroundColor: theme.palette.background.paper,
            "&:hover:not(.Mui-focused):not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline": {
              borderColor: theme.palette.text.disabled,
            },
          }),
          notchedOutline: ({ theme }) => ({ borderColor: theme.palette.divider }),
        },
      },
      MuiLink: {
        defaultProps: { underline: "hover" },
      },
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 40 },
          // the underline glides to the new tab on a spring (MUI moves it with left / width, a 3px bar, so cheap)
          indicator: {
            transition: `left ${SPRING.duration}ms ${SPRING.easing}, width ${SPRING.duration}ms ${SPRING.easing}`,
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          // the label's color follows the underline instead of switching at once
          root: { textTransform: "none", fontWeight: 500, minHeight: 40, fontSize: 14, transition: hoverTransition("color") },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme }) => ({ borderColor: theme.palette.divider, padding: "10px 12px" }),
          head: ({ theme }) => ({
            fontSize: 12,
            fontWeight: 600,
            color: theme.palette.text.secondary,
            borderBottomWidth: 2,
            paddingTop: 8,
            paddingBottom: 8,
          }),
        },
      },
      MuiAlert: {
        styleOverrides: {
          // an alert is a Paper too, but a message inside a page, not a card
          root: { alignItems: "center", "&&": { boxShadow: "none", borderRadius: PANEL_RADIUS } },
        },
      },
      MuiSnackbarContent: {
        styleOverrides: { root: { borderRadius: PANEL_RADIUS } },
      },
      MuiSkeleton: {
        styleOverrides: { rounded: { borderRadius: PANEL_RADIUS } },
      },
      MuiLinearProgress: {
        styleOverrides: { root: { borderRadius: PILL_RADIUS } },
      },
      MuiSnackbar: {
        // messages rise in from the bottom edge on the spring and drop back out faster (RiseIn)
        defaultProps: { slots: { transition: RiseIn }, transitionDuration: { enter: SPRING.duration, exit: SNACKBAR_EXIT_MS } },
      },
      MuiDialog: {
        // the paper grows out of the clicked button and goes back into it (ZoomFromTrigger); the fade and
        // backdrop stay quick
        defaultProps: { slots: { transition: ZoomFromTrigger }, transitionDuration: { enter: 220, exit: DIALOG_EXIT_MS } },
        // the cards' corners; a full-screen dialog (phones) keeps square edges
        styleOverrides: {
          paper: ({ ownerState }) => (ownerState.fullScreen ? {} : { borderRadius: CARD_RADIUS }),
        },
      },
      MuiDialogTitle: {
        styleOverrides: {
          root: { fontSize: 20, fontWeight: 600 },
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            // nav rows are wide, so a very slight press
            ...pressable(0.98),
            // active navigation item
            "&.Mui-selected": {
              backgroundColor: theme.palette.navActive.background,
              color: theme.palette.navActive.text,
            },
            "&.Mui-selected:hover": { backgroundColor: theme.palette.navActive.hover },
          }),
        },
      },
    },
  });
};
