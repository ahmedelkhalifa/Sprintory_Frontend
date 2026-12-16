import ConfirmDialog from "../general/ConfirmDialog";
import { listProjectFileTasks } from "../../api/projectFilesApi";
import { useAsync } from "../../hooks/useAsync";
import { deleteFileMessage } from "../../utils/projectFile";

// Delete a project file (§3.4): it leaves the Files tab and every task it was attached to, with no restore. When it's
// in use, the tasks are named (§3.6); until they load (or if that fails) the count alone has to do.
const DeleteFileDialog = ({ open = true, file, loading, error, onConfirm, onClose }) => {
  const tasks = useAsync((signal) => listProjectFileTasks(file.id, signal), [file.id], {
    enabled: file.attachedTaskCount > 0,
  });

  return (
    <ConfirmDialog
      open={open}
      title="Delete this file?"
      message={deleteFileMessage(file, tasks.data ?? null)}
      confirmLabel="Delete file"
      tone="danger"
      loading={loading}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
};

export default DeleteFileDialog;
