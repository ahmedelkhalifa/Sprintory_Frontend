import { hoverTransition, pressable } from "../../theme/motion";

// The Backlog tables' shared measures, so a card's heading, its column names, the task rows and the quick-add row
// line up. Everything starts with the same 36px gutter: the fold arrow in a heading, the drag handle in a row, the
// "+" in the quick-add row; names, column names and type icons then share one left edge.
export const ROW_HEIGHT = 44;
export const ROW_GAP = 1.5;
export const GUTTER = 36;
export const KEY_WIDTH = 60;

// The columns follow the table's own width, not the screen's (the sidebar takes its share), so the card around
// them is the size container (containerSx); so is the copy that follows the pointer while dragging.
export const containerSx = { containerType: "inline-size" };
const MEDIUM = "@container (min-width: 620px)";
const ROOMY = "@container (min-width: 780px)";
const WIDE = "@container (min-width: 980px)";
const FULL = "@container (min-width: 1120px)";

// The wide table shares its free space between the columns instead of leaving it all after the title. Narrower ones
// drop the milestone, then the column names and the words beside the marks, then the label, then the key and status.
export const gridSx = {
  display: "grid",
  alignItems: "center",
  columnGap: ROW_GAP,
  pr: 1,
  // task, priority, points, person, actions
  gridTemplateColumns: "minmax(0, 1fr) 20px 24px 24px 28px",
  // + status after the task
  [MEDIUM]: { gridTemplateColumns: "minmax(0, 1fr) 124px 20px 28px 24px 28px" },
  // + label after the priority
  [ROOMY]: { gridTemplateColumns: "minmax(0, 1fr) 124px 20px 136px 28px 24px 28px" },
  // + the column names, the priority in words and the person's name
  [WIDE]: {
    columnGap: 2,
    gridTemplateColumns: "minmax(0, 3.2fr) minmax(112px, 1fr) minmax(84px, 0.8fr) minmax(104px, 1fr) 44px minmax(128px, 1.25fr) 28px",
  },
  // + milestone after the label
  [FULL]: {
    gridTemplateColumns:
      "minmax(0, 3.2fr) minmax(112px, 1fr) minmax(84px, 0.8fr) minmax(104px, 1fr) minmax(112px, 1.1fr) 44px minmax(128px, 1.25fr) 28px",
  },
};

// cells that are only there from a width on (a hidden cell leaves the grid, so the others keep their columns)
export const fromMediumSx = { display: "none", [MEDIUM]: { display: "flex" } };
export const fromRoomySx = { display: "none", [ROOMY]: { display: "flex" } };
export const fromWideSx = { display: "none", [WIDE]: { display: "flex" } };
export const fromFullSx = { display: "none", [FULL]: { display: "flex" } };
export const wideGridOnlySx = { display: "none", [WIDE]: { display: "grid" } };

// a title takes two lines on a phone-sized table, one line from there on
export const titleSx = {
  overflow: "hidden",
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  [MEDIUM]: { display: "block", whiteSpace: "nowrap", textOverflow: "ellipsis" },
};

// a row's quiet controls (the drag handle, the "..." button): hidden until the row is hovered or has the focus,
// kept while their menu is open and on the copy being dragged, always shown on touch screens (no hover there).
// The opacity goes into pressable's transition, so the press isn't dropped
export const revealSx = {
  width: 28,
  height: 28,
  p: 0,
  ...pressable(0.92, hoverTransition("background-color", "color", "opacity")),
  opacity: 0,
  ".backlog-row:hover &, .backlog-row:focus-within &, .backlog-row.is-raised &, &[aria-expanded='true']": { opacity: 1 },
  "@media (hover: none)": { opacity: 1 },
};
