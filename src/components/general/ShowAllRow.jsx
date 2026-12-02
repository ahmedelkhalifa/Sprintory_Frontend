import { Box, Button } from "@mui/material";

// The row under a list that starts short: "Show all 12 goals" opens the rest, "Show fewer" folds it again.
// `noun` is the plural ("goals"); the caller renders it only when there are more items than it shows at first.
const ShowAllRow = ({ expanded, total, noun, onToggle }) => (
  <Box sx={{ px: { xs: 2, sm: 3 }, py: 1, borderTop: 1, borderColor: "divider" }}>
    <Button size="small" aria-expanded={expanded} onClick={onToggle}>
      {expanded ? "Show fewer" : `Show all ${total} ${noun}`}
    </Button>
  </Box>
);

export default ShowAllRow;
