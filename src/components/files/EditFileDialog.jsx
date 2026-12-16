import { useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import { updateProjectFile } from "../../api/projectFilesApi";
import { useSubmit } from "../../hooks/useSubmit";
import { PROJECT_FILE_ERROR_MESSAGES } from "../../constants/tasks";
import { MAX_FILE_DESCRIPTION, MAX_FILE_NAME, fileUpdateRequest, validateFileEdit } from "../../utils/projectFile";

// Rename or describe a project file (§3.3): the content never changes, and the backend keeps an extension of the
// file's type, so "Brand 2027" comes back as "Brand 2027.pdf" (`onSaved(updated)` gets the backend's answer).
// Mount it per file.
const EditFileDialog = ({ open = true, file, onClose, onSaved }) => {
  const [values, setValues] = useState({ fileName: file.fileName, description: file.description ?? "" });
  const [errors, setErrors] = useState({});
  const submit = useSubmit(PROJECT_FILE_ERROR_MESSAGES);

  const change = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const save = async (event) => {
    event.preventDefault();
    const found = validateFileEdit(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const body = fileUpdateRequest(file, values);
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    const { ok, result, error } = await submit.run(() => updateProjectFile(file.id, body));
    if (ok) onSaved(result);
    else if (error.response?.data?.fieldErrors) setErrors(error.response.data.fieldErrors);
  };

  return (
    <Dialog open={open} onClose={submit.submitting ? undefined : onClose} fullWidth maxWidth="sm">
      <Box component="form" noValidate onSubmit={save}>
        <DialogTitle>Rename or describe</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
            <TextField
              label="Name"
              value={values.fileName}
              onChange={change("fileName")}
              error={Boolean(errors.fileName)}
              helperText={errors.fileName || "The file type's extension is kept, so a missing one is added back."}
              slotProps={{ htmlInput: { maxLength: MAX_FILE_NAME } }}
              fullWidth
              autoFocus
            />
            <TextField
              label="Description"
              value={values.description}
              onChange={change("description")}
              error={Boolean(errors.description)}
              helperText={errors.description || `${values.description.trim().length} / ${MAX_FILE_DESCRIPTION}`}
              placeholder="What's in it, which version, who it's for"
              multiline
              minRows={2}
              maxRows={6}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={onClose} disabled={submit.submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting}>
            Save
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default EditFileDialog;
