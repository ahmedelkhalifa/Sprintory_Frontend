import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, Typography } from "@mui/material";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import ToneDialogTitle from "../general/ToneDialogTitle";
import { conflictLines } from "../../utils/dependency";

// "Save dates with a conflict?" (schedule-docs §5): the new dates start a blocked task before its blocker is due,
// end a blocker after the task it blocks starts, or end the task after its milestone. Allowed, so only a warning;
// after "Save anyway" the caller sends the same dates with `confirmScheduleConflict: true`. The conflicts come from
// the backend's 409 SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED
const ScheduleConflictDialog = ({ open = true, task, conflicts, loading, error, onConfirm, onClose }) => {
  const lines = conflictLines(conflicts, task);

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} maxWidth="xs" fullWidth>
      <ToneDialogTitle tone="warning" Icon={EventBusyOutlinedIcon}>
        Save dates with a conflict?
      </ToneDialogTitle>
      <DialogContent>
        {lines.length === 1 ? (
          <DialogContentText sx={{ overflowWrap: "anywhere" }}>{lines[0]}</DialogContentText>
        ) : (
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {lines.map((line) => (
              <Typography key={line} component="li" variant="body2" sx={{ overflowWrap: "anywhere", "& + &": { mt: 0.5 } }}>
                {line}
              </Typography>
            ))}
          </Box>
        )}
        <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
          The Timeline and the project's health will show it as a conflict.
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={loading} color="inherit">
          Cancel
        </Button>
        <Button onClick={onConfirm} loading={loading} variant="contained" color="warning">
          Save anyway
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ScheduleConflictDialog;
