import { Alert, Box, Button, Typography } from "@mui/material";
import SwapVertRoundedIcon from "@mui/icons-material/SwapVertRounded";
import { filterButtonSx } from "../tasks/filters/filterStyles";

// the Backlog heading's switch to the Assistant's suggested order (PMP-197)
export const SuggestedOrderButton = ({ on, onChange }) => (
  <Button
    size="small"
    variant="outlined"
    startIcon={<SwapVertRoundedIcon />}
    aria-pressed={on}
    onClick={() => onChange(!on)}
    sx={{ ...filterButtonSx(on), height: 32 }}
  >
    Sort by suggested order
  </Button>
);

// Above the rows while it's on: that only the view is sorted, or why it isn't (the rows then keep their saved order).
// `order` is useSuggestedPriorities' load of every scored task
export const SuggestedOrderNote = ({ order }) => (
  <Box sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: "divider" }}>
    {order.error ? (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={order.reload}>
            Try again
          </Button>
        }
      >
        {order.error}
      </Alert>
    ) : (
      <Typography variant="body2" role="status" sx={{ color: "text.secondary" }}>
        {order.data
          ? "Sorted by the Assistant's suggested order, on your screen only. The saved order hasn't changed, and dragging is off."
          : "Loading the suggested order…"}
      </Typography>
    )}
  </Box>
);
