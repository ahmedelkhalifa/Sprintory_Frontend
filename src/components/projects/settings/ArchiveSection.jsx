import { Box, Button, Divider, Typography } from "@mui/material";
import SectionCard from "../../general/SectionCard";

// what each complete / reopen / archive / restore row says; the confirmation dialog repeats it before anything happens
const STATUS_ROWS = {
  complete: {
    title: "Complete this project",
    text: "The work is formally closed: the project becomes read-only and a closure summary is saved. You can reopen it later.",
  },
  reopen: {
    title: "Reopen this project",
    text: "It becomes active and editable again. The closure summary is kept.",
  },
  archive: {
    title: "Archive this project",
    text: "It becomes read-only and is hidden from the project list. You can restore it at any time.",
  },
  restore: {
    title: "Restore this project",
    text: "It returns to the state it was archived from.",
  },
};

// the same colors as the confirmation windows: complete and archive amber (they lock the project), the way back plain
const buttonColor = (action) => (action === "archive" || action === "complete" ? "warning" : "inherit");

// Settings → Complete or archive. `actions` from statusActionsFor; each opens the same confirmation dialog as the
// "Project settings" menu, through `onAction(type)`.
const ArchiveSection = ({ actions, onAction }) => (
  <SectionCard title="Complete or archive">
    {actions.map(({ action, label, Icon }, index) => (
      <Box key={action}>
        {index > 0 && <Divider />}
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { sm: "center" },
            justifyContent: "space-between",
            gap: 2,
            px: { xs: 2, sm: 3 },
            py: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }}>{STATUS_ROWS[action].title}</Typography>
            <Typography variant="body2" color="text.secondary">
              {STATUS_ROWS[action].text}
            </Typography>
          </Box>
          <Button
            variant="outlined"
            color={buttonColor(action)}
            startIcon={<Icon />}
            onClick={() => onAction(action)}
            sx={{
              flexShrink: 0,
              alignSelf: { xs: "flex-start", sm: "center" },
              borderColor: buttonColor(action) === "inherit" ? "divider" : undefined,
            }}
          >
            {label}
          </Button>
        </Box>
      </Box>
    ))}
  </SectionCard>
);

export default ArchiveSection;
