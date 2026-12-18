import { Box, Link, Typography } from "@mui/material";
import QuietChip from "../general/QuietChip";
import { insightScore, insightSeverity, insightTypeLabel } from "../../utils/insight";

// An insight's severity in words, with its color only on the dot
export const SeverityChip = ({ severity }) => {
  const { text, tone } = insightSeverity(severity);
  return <QuietChip tone={tone}>{text}</QuietChip>;
};

// One insight in a list, on the Overview's card and the Assistant page: its severity, type and score, its title, the
// "Why?" that opens the explanation, and the caller's own `action` (Dismiss / Undo) next to it. All of it is plain text
const InsightRow = ({ insight, px, divider, onWhy, action }) => (
  <Box
    component="li"
    sx={{ listStyle: "none", px, py: 1.5, ...(divider && { borderBottom: 1, borderColor: "divider" }) }}
  >
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5 }}>
      <SeverityChip severity={insight.severity} />
      <Typography variant="caption" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
        {insightTypeLabel(insight.type)} · {insightScore(insight.score)}
      </Typography>
    </Box>
    <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 500, overflowWrap: "anywhere" }}>
      {insight.title}
    </Typography>
    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mt: 0.5, minHeight: 28 }}>
      <Link
        component="button"
        type="button"
        variant="body2"
        underline="hover"
        aria-haspopup="dialog"
        aria-label={`Why? ${insight.title}`}
        onClick={() => onWhy(insight)}
      >
        Why?
      </Link>
      {action}
    </Box>
  </Box>
);

export default InsightRow;
