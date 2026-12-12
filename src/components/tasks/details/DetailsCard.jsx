import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { CARD_RADIUS } from "../../../theme/layout";

// The "Details" card of a task or subtask: a header that folds it (a hairline under it while open), then the
// groups of rows (DetailSubhead, DetailRow).
const DetailsCard = ({ children }) => (
  <Accordion
    defaultExpanded
    disableGutters
    elevation={0}
    sx={{
      border: 1,
      borderColor: "divider",
      // && because the accordion sets its first and last corners itself
      "&&": { borderRadius: CARD_RADIUS },
      "&:before": { display: "none" },
    }}
  >
    <AccordionSummary
      expandIcon={<ExpandMoreIcon />}
      sx={{ px: 2, "&.Mui-expanded": { borderBottom: 1, borderColor: "divider" } }}
    >
      <Typography sx={{ fontWeight: 600 }}>Details</Typography>
    </AccordionSummary>
    <AccordionDetails sx={{ px: 2, pt: 1.5, pb: 2 }}>{children}</AccordionDetails>
  </Accordion>
);

export default DetailsCard;
