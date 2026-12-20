import { Button } from "@mui/material";

// "Apply: Set priority to High" on a suggested action (PMP-200). It only opens the proposal card, which previews the
// change: nothing is changed until Apply on the card. `apply` is { label, onClick, loading }
const ApplyButton = ({ apply, about }) => (
  <Button
    size="small"
    variant="outlined"
    loading={apply.loading}
    disabled={apply.disabled}
    aria-label={`Apply: ${apply.label}: ${about}`}
    onClick={apply.onClick}
    sx={{ minHeight: 24, py: 0, overflowWrap: "anywhere" }}
  >
    Apply: {apply.label}
  </Button>
);

export default ApplyButton;
