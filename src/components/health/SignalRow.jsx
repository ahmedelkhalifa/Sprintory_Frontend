import { Link as RouterLink } from "react-router-dom";
import { ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import HealthPill from "./HealthPill";
import { CARD_PX } from "../projects/overview/cardLayout";
import { prefersReducedMotion } from "../../theme/motion";

const rowSx = { px: CARD_PX, py: 1.25, gap: 1.5 };

// a target on the same page (the Overview's own Milestones section)
const scrollToSection = (id) =>
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });

// One risk in a list: its icon, its name and its count, in the Overview's Status section and the Progress report.
// `row` is { title, pill, tone, label, to, scrollTo }: with a `pill` the whole row is the link (to its page, or a scroll
// to a section of this one) and the count is a quiet chip with a dot in the risk's color; without one it's plain text
// and a muted "None" (no green check: a healthy project would show a column of them, and the word already says it)
const SignalRow = ({ row, Icon, last }) => {
  const content = (
    <>
      <ListItemIcon sx={{ minWidth: 0, color: "text.secondary" }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText primary={row.title} slotProps={{ primary: { variant: "body2", noWrap: true } }} sx={{ my: 0, minWidth: 0 }} />
      {row.pill ? (
        <HealthPill tone={row.tone} quiet>
          {row.pill}
        </HealthPill>
      ) : (
        <Typography variant="body2" sx={{ flexShrink: 0, color: "text.secondary" }}>
          None
        </Typography>
      )}
    </>
  );

  if (!row.to && !row.scrollTo) {
    return (
      <ListItem divider={!last} sx={rowSx}>
        {content}
      </ListItem>
    );
  }
  const link = row.to ? { component: RouterLink, to: row.to } : { onClick: () => scrollToSection(row.scrollTo) };
  return (
    <ListItem disablePadding divider={!last}>
      <ListItemButton {...link} aria-label={`${row.title}: ${row.label}`} sx={rowSx}>
        {content}
      </ListItemButton>
    </ListItem>
  );
};

export default SignalRow;
