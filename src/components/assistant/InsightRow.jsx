import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import QuietChip from "../general/QuietChip";
import ApplyButton from "./ApplyButton";
import { insightScore, insightSeverity, insightSubjectLabel, insightTypeLabel, insightSpokenName } from "../../utils/insight";

// An insight's severity in words, with its color only on the dot
export const SeverityChip = ({ severity }) => {
  const { text, tone } = insightSeverity(severity);
  return <QuietChip tone={tone}>{text}</QuietChip>;
};

// One insight in a list, on the Overview's card and the Assistant page: its severity, type and score, its title, the
// "Why?" that opens the explanation, the suggested actions that have a page (`links`: [{ label, to }], each opens the
// page where the change is made by hand), `applies` ([{ label, onClick, loading }]: Apply opens a proposal, PMP-200) and the caller's own `action` (Dismiss / Undo) next to them. Under a risk's
// general title goes who or what it is about (`subject.label`), so rows of one kind differ. All plain text
const InsightRow = ({ insight, px, divider, onWhy, action, links = [], applies = [] }) => {
  const subject = insightSubjectLabel(insight);
  const spoken = insightSpokenName(insight);
  return (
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
    {subject && (
      <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
        {subject}
      </Typography>
    )}
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.25, mt: 0.5, minHeight: 28 }}>
      <Link
        component="button"
        type="button"
        variant="body2"
        underline="hover"
        aria-haspopup="dialog"
        aria-label={`Why? ${spoken}`}
        onClick={() => onWhy(insight)}
      >
        Why?
      </Link>
      {links.map((link, index) => (
        <Link
          key={`${index}:${link.to}`}
          component={RouterLink}
          to={link.to}
          variant="body2"
          underline="hover"
          aria-label={`${link.label}: ${spoken}`}
          sx={{ overflowWrap: "anywhere" }}
        >
          {link.label}
        </Link>
      ))}
      {applies.map((apply, index) => (
        <ApplyButton key={`${index}:${apply.label}`} apply={apply} about={spoken} />
      ))}
      {action}
    </Box>
  </Box>
  );
};

export default InsightRow;
