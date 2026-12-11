import { alpha } from "@mui/material/styles";
import { hoverTransition } from "../../theme/motion";

// a real code face: the system's own mono (SF Mono on a Mac, Consolas on Windows), never the browser's "monospace"
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

// The look of rich text, shared by the editor and the read-only RichText, from theme tokens (so it follows dark mode).
// Mentions carry the class "mention" in both.
export const richTextSx = (theme) => ({
  overflowWrap: "anywhere",
  lineHeight: 1.6,
  "& ::selection": { bgcolor: alpha(theme.palette.primary.main, 0.2) },
  "& p": { m: 0, mb: 0.75 },
  "& p:last-child": { mb: 0 },
  "& h1, & h2, & h3": { mt: 1.5, mb: 0.5, lineHeight: 1.3, fontWeight: 600, letterSpacing: "-0.01em" },
  "& h1": { fontSize: 20 },
  "& h2": { fontSize: 17 },
  "& h3": { fontSize: 15 },
  "& ul, & ol": { pl: 3, my: 0.75 },
  "& li::marker": { color: theme.palette.text.secondary },
  "& li p": { mb: 0.25 },
  // a quote: a thin rounded rule and quieter text, not a thick bar
  "& blockquote": {
    position: "relative",
    m: 0,
    my: 1,
    pl: 1.75,
    color: "text.secondary",
    "&::before": {
      content: '""',
      position: "absolute",
      left: 0,
      top: 2,
      bottom: 2,
      width: 2,
      borderRadius: 1,
      bgcolor: "text.disabled",
    },
  },
  "& code": {
    px: 0.5,
    py: "1px",
    borderRadius: "4px",
    border: 1,
    borderColor: "divider",
    bgcolor: "action.hover",
    fontFamily: MONO,
    fontSize: "0.86em",
  },
  "& pre": {
    p: 1.5,
    my: 1,
    borderRadius: "6px",
    border: 1,
    borderColor: "divider",
    bgcolor: "action.hover",
    overflowX: "auto",
    whiteSpace: "pre-wrap",
    fontSize: 13,
    lineHeight: 1.55,
  },
  "& pre code": { p: 0, border: 0, bgcolor: "transparent", fontSize: "inherit" },
  "& .tableWrapper": { overflowX: "auto", my: 1 },
  "& table": { borderCollapse: "collapse", width: "100%", my: 1, tableLayout: "fixed" },
  "& td, & th": { border: 1, borderColor: "divider", px: 1, py: 0.75, verticalAlign: "top", textAlign: "left", minWidth: 48 },
  // a header row by weight and a stronger rule under it, no gray fill
  "& th": { fontWeight: 600, borderBottomColor: theme.palette.text.disabled },
  "& .selectedCell": { bgcolor: alpha(theme.palette.primary.main, 0.12) },
  "& hr": { border: 0, borderTop: 1, borderColor: "divider", my: 1.5 },
  // a thin underline a little below the text, full strength on hover
  "& a": {
    color: "navActive.text",
    textDecorationLine: "underline",
    textDecorationThickness: "1px",
    textUnderlineOffset: "2px",
    textDecorationColor: alpha(theme.palette.primary.main, 0.4),
    transition: hoverTransition("text-decoration-color"),
    "&:hover": { textDecorationColor: "currentColor" },
  },
  "& .mention": {
    px: 0.5,
    borderRadius: "4px",
    fontWeight: 500,
    color: "navActive.text",
    bgcolor: alpha(theme.palette.primary.main, 0.12),
  },
});
