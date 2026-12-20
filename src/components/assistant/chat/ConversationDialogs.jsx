import { useRef, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import ConfirmDialog from "../../general/ConfirmDialog";
import { useSubmit } from "../../../hooks/useSubmit";
import { deleteConversation, renameConversation } from "../../../api/assistantChatApi";
import { CHAT_ERROR_MESSAGES, TITLE_MAX, titleError } from "../../../utils/assistantChat";

// Rename: the backend trims it and keeps it at most 120 characters; it doesn't move the conversation or keep it longer
export const RenameConversationDialog = ({ open = true, projectId, conversation, onClose, onRenamed }) => {
  const [title, setTitle] = useState(conversation.title ?? "");
  const [touched, setTouched] = useState(false);
  const submit = useSubmit(CHAT_ERROR_MESSAGES);
  const inputRef = useRef(null);
  const invalid = titleError(title);

  const save = async (event) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    const { ok, result, error } = await submit.run(() => renameConversation(projectId, conversation.id, title.trim()));
    if (ok) onRenamed(result);
    else if (error?.response?.status === 404) onRenamed(null, conversation.id);
  };

  return (
    <Dialog
      open={open}
      onClose={submit.submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      // autoFocus doesn't hold while the dialog grows in from the menu, so the field is focused once it's in
      slotProps={{ transition: { onEntered: () => inputRef.current?.select() } }}
    >
      <form onSubmit={save} noValidate>
        <DialogTitle>Rename conversation</DialogTitle>
        <DialogContent>
          <TextField
            inputRef={inputRef}
            fullWidth
            label="Name"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => setTouched(true)}
            error={touched && Boolean(invalid)}
            helperText={touched && invalid ? invalid : `${title.trim().length} / ${TITLE_MAX}`}
            sx={{ mt: 1 }}
          />
          {submit.error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {submit.error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

// Delete: the conversation and all its messages, for good. A 404 means it was already gone, which is what was asked
export const DeleteConversationDialog = ({ open = true, projectId, conversation, onClose, onDeleted }) => {
  const submit = useSubmit(CHAT_ERROR_MESSAGES);
  const confirm = async () => {
    const { ok, error } = await submit.run(() => deleteConversation(projectId, conversation.id));
    if (ok || error?.response?.status === 404) onDeleted(conversation.id);
  };
  return (
    <ConfirmDialog
      open={open}
      tone="danger"
      title="Delete conversation?"
      message={`"${conversation.title}" and all its messages will be deleted. This can't be undone.`}
      confirmLabel="Delete"
      loading={submit.submitting}
      error={submit.error}
      onConfirm={confirm}
      onClose={onClose}
    />
  );
};
