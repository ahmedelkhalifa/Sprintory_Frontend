import { hoverTransition } from "../../theme/motion";

// The home page's sections sit right on the page: a heading, then rows between hairlines. The rows' text starts on the
// page's edge like the heading, so the gray under the pointer reaches 12px past it on both sides.
export const ROW_SX = {
  position: "relative",
  isolation: "isolate",
  borderBottom: 1,
  borderColor: "divider",
  "&::before": {
    content: '""',
    position: "absolute",
    inset: "0 -12px",
    zIndex: -1,
    borderRadius: 1.5,
    transition: hoverTransition("background-color"),
  },
  "&:hover::before, &:has(a:focus-visible)::before": { bgcolor: "action.hover" },
};

// the row's one link, stretched over all of it (as wide as the gray)
export const ROW_LINK_SX = {
  color: "text.primary",
  "&::after": { content: '""', position: "absolute", inset: "0 -12px", borderRadius: 1.5 },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
};

export const LIST_SX = { m: 0, p: 0, listStyle: "none" };
