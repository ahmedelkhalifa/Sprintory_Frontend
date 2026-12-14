import { useRef, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import { errorMessage } from "../../utils/apiError";

// small "type a name" dialog used to create workspaces and teams, and to rename a team (`initialName`; mount it only
// while open then); onSubmit(name) should throw on failure so the error shows inside the dialog
const NameDialog = ({ open, title, label, initialName = "", submitLabel = "Create", onClose, onSubmit }) => {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  // once the window is gone, so its text doesn't change while it closes
  const reset = () => {
    setName(initialName);
    setError(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError("Name is required.");
    if (trimmed.length > 100) return setError("Name must be at most 100 characters.");

    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      slotProps={{
        paper: { component: "form", onSubmit: submit },
        // autoFocus on the field doesn't work while the dialog is still animating in
        transition: { onEntered: () => inputRef.current?.focus(), onExited: reset },
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <TextField
          fullWidth
          margin="dense"
          label={label}
          inputRef={inputRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">Cancel</Button>
        <Button type="submit" variant="contained" loading={busy}>{submitLabel}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default NameDialog;
