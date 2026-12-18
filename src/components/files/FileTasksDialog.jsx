import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import { listProjectFileTasks } from "../../api/projectFilesApi";
import { useAsync } from "../../hooks/useAsync";
import { PROJECT_FILE_ERROR_MESSAGES } from "../../constants/tasks";
import { taskPath } from "../../utils/task";

// "Used in 3 tasks": the live tasks and subtasks a project file is attached to (§3.6), each a link to its page
const FileTasksDialog = ({ open = true, workspace, project, file, onClose }) => {
  const state = useAsync((signal) => listProjectFileTasks(file.id, signal), [file.id], {
    fallback: "Couldn't load the tasks. Please try again.",
    messages: PROJECT_FILE_ERROR_MESSAGES,
  });
  const tasks = state.data ?? [];

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ pb: 0.5 }}>Tasks using this file</DialogTitle>
      <DialogContent>
        <Typography variant="body2" noWrap title={file.fileName} sx={{ color: "text.secondary", mb: 1.5 }}>
          {file.fileName}
        </Typography>
        <LoadState
          loading={!state.data && !state.error}
          error={state.error}
          onRetry={state.reload}
          isEmpty={tasks.length === 0}
          emptyMessage="It isn't attached to any task now."
          rows={3}
          px={0}
          avatar={false}
        >
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {tasks.map((task) => (
              <Box component="li" key={task.id} sx={{ display: "flex", gap: 1.25, py: 1, borderTop: 1, borderColor: "divider" }}>
                <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600, flexShrink: 0 }}>
                  {task.key}
                </Typography>
                <Link component={RouterLink} to={taskPath(workspace, project, task.id)} variant="body2" underline="hover" noWrap sx={{ minWidth: 0, color: "text.primary" }}>
                  {task.title}
                </Link>
                {task.parentTaskId && (
                  <Typography variant="caption" sx={{ color: "text.secondary", flexShrink: 0, ml: "auto" }}>
                    Subtask
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        </LoadState>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FileTasksDialog;
