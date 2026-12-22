import { useState } from "react";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, TextField, Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ArchiveOutlined, DeleteForeverOutlined, UnarchiveOutlined } from "@mui/icons-material";
import { archiveWorkspace, deleteWorkspace, renameWorkspace, restoreWorkspace } from "../../api/workspacesApi";
import { errorMessage } from "../../utils/apiError";
import { isWorkspaceArchived } from "../../utils/workspace";
import { removeWorkspaceLogo, uploadWorkspaceLogo } from "../../api/imagesApi";
import PictureField from "../general/PictureField";
import WorkspaceAvatar from "./WorkspaceAvatar";
import AssistantSection from "../assistant/AssistantSection";

// admin-only: the logo (images-docs.md, saved on its own), rename, the Assistant (ai-docs.md §11.10), archive/restore, and delete (only once archived, as the backend requires).
// Mount it only while open, so the name field starts from the current workspace name
const WorkspaceSettingsDialog = ({ open = true, workspace, onClose, onChanged, onDeleted }) => {
  const [name, setName] = useState(workspace.name);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const archived = isWorkspaceArchived(workspace);

  const run = async (action, after) => {
    setBusy(true);
    setError(null);
    try {
      after(await action());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const rename = () => {
    const trimmed = name.trim();
    if (!trimmed) return setError("Name is required.");
    if (trimmed.length > 100) return setError("Name must be at most 100 characters.");
    run(() => renameWorkspace(workspace.id, trimmed), onChanged);
  };
  const toggleArchive = () =>
    run(() => (archived ? restoreWorkspace(workspace.id) : archiveWorkspace(workspace.id)), onChanged);
  const remove = () => run(() => deleteWorkspace(workspace.id), () => onDeleted());

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Workspace settings</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Typography sx={{ fontWeight: 600, mt: 1, mb: 1 }}>Logo</Typography>
        <PictureField
          kind="workspace"
          id={workspace.id}
          noun="logo"
          preview={
            <WorkspaceAvatar
              workspace={workspace}
              size={64}
              radius={2}
              tileSx={{ bgcolor: "navActive.background", color: "navActive.text", fontWeight: 700, fontSize: 22 }}
            />
          }
          onUpload={(file) => uploadWorkspaceLogo(workspace.id, file)}
          onRemove={() => removeWorkspaceLogo(workspace.id)}
          disabled={archived}
          disabledText="Restore the workspace to change its logo."
        />

        <Divider sx={{ my: 3 }} />

        <Typography sx={{ fontWeight: 600 }}>Name</Typography>
        <Box sx={{ display: "flex", gap: 1.5, mt: 1 }}>
          <TextField
            fullWidth
            size="small"
            value={name}
            disabled={archived}
            onChange={(e) => setName(e.target.value)}
          />
          <Button variant="contained" onClick={rename} disabled={busy || archived}>Save</Button>
        </Box>
        {archived && (
          <Typography variant="caption" color="text.secondary">Restore the workspace to rename it.</Typography>
        )}

        <Divider sx={{ my: 3 }} />

        <Typography variant="h6" component="h3" sx={{ mb: 1 }}>Rin, your AI assistant</Typography>
        <AssistantSection workspaceId={workspace.id} archived={archived} />

        <Divider sx={{ my: 3 }} />

        <Typography sx={{ fontWeight: 600 }}>{archived ? "Restore workspace" : "Archive workspace"}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
          {archived
            ? "Restoring makes the workspace editable again."
            : "An archived workspace becomes read-only. You can restore it at any time."}
        </Typography>
        {/* archiving takes the workspace out of use (amber); restoring is an ordinary action */}
        <Button
          variant="outlined"
          color={archived ? "primary" : "warning"}
          startIcon={archived ? <UnarchiveOutlined /> : <ArchiveOutlined />}
          onClick={toggleArchive}
          disabled={busy}
        >
          {archived ? "Restore" : "Archive"}
        </Button>

        {archived && (
          // the danger zone: red-edged, so it never reads like the settings above it
          <Box
            sx={{
              mt: 3,
              p: 2,
              border: 1,
              borderColor: "error.main",
              borderRadius: 2,
              bgcolor: (theme) => alpha(theme.palette.error.main, 0.06),
            }}
          >
            <Typography sx={{ fontWeight: 600, display: "flex", alignItems: "center", gap: 1 }} color="error">
              <DeleteForeverOutlined fontSize="small" />
              Delete permanently
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
              This removes the workspace and everything inside it and cannot be undone. Type{" "}
              <b>{workspace.name}</b> to confirm.
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <TextField
                fullWidth
                size="small"
                color="error"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                slotProps={{ htmlInput: { "aria-label": "Workspace name to confirm" } }}
                sx={{ bgcolor: "background.paper" }}
              />
              <Button
                variant="contained"
                color="error"
                onClick={remove}
                disabled={busy || confirm !== workspace.name}
                sx={{ flexShrink: 0 }}
              >
                Delete
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default WorkspaceSettingsDialog;
