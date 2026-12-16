import { useState } from "react";
import { Alert, Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import AttachmentIcon from "./AttachmentIcon";
import AttachmentImage from "./AttachmentImage";
import LoadState from "../../general/LoadState";
import Pager from "../../general/Pager";
import SearchField from "../../general/SearchField";
import { attachProjectFile, listProjectFiles } from "../../../api/projectFilesApi";
import { usePagedList } from "../../../hooks/usePagedList";
import { useSubmit } from "../../../hooks/useSubmit";
import { PROJECT_FILE_ERROR_MESSAGES } from "../../../constants/tasks";
import { formatFileSize } from "../../../utils/attachment";
import { pressable } from "../../../theme/motion";

const PAGE_SIZE = 8;
const THUMBNAIL = 32;

// "Add from project files" on a task's Attachments (backend project-files-docs §6.2): the project's files, searched on
// the server, newest first; a click puts that one file on the task (§3.7 with this task only), so nothing is uploaded
// twice. Files already on the task (`attachedIds`) can't be picked again. `onAdded` reloads the list and the history.
const AddProjectFileDialog = ({ open = true, project, taskId, attachedIds, onAdded, onClose }) => {
  const list = usePagedList((params, signal) => listProjectFiles(project.id, { ...params, order: "NEWEST" }, signal), [project.id], {
    size: PAGE_SIZE,
    fallback: "Couldn't load the project files. Please try again.",
    messages: PROJECT_FILE_ERROR_MESSAGES,
  });
  const add = useSubmit(PROJECT_FILE_ERROR_MESSAGES);
  const [addingId, setAddingId] = useState(null);

  const pick = async (file) => {
    if (add.submitting) return;
    setAddingId(file.id);
    const { ok } = await add.run(() => attachProjectFile(file.id, { taskIds: [taskId] }));
    setAddingId(null);
    if (ok) onAdded(file);
    // the file was deleted meanwhile: the list shows what's left
    else list.reload();
  };

  const searching = list.search.trim() !== "";

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pb: 0.5 }}>Add from project files</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          The file stays in the project files; this task gets it too.
        </Typography>
        <SearchField value={list.search} onChange={list.setSearch} placeholder="Search files" sx={{ width: "100%", mb: 1.5 }} />
        {add.error && (
          <Alert severity="error" onClose={add.clearError} sx={{ mb: 1.5 }}>
            {add.error}
          </Alert>
        )}
        <LoadState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={list.items.length === 0}
          emptyMessage={searching ? "No files match your search." : "This project has no files yet. Upload them on its Files tab."}
          rows={3}
          px={0}
        >
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {list.items.map((file) => {
              const attached = attachedIds.has(file.id);
              return (
                <Box component="li" key={file.id} sx={{ borderTop: 1, borderColor: "divider" }}>
                  <ButtonBase
                    disabled={attached || add.submitting}
                    onClick={() => pick(file)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      width: "100%",
                      px: 1,
                      py: 1,
                      textAlign: "left",
                      borderRadius: 1.5,
                      "&:hover": { bgcolor: "action.hover" },
                      "&.Mui-disabled": { opacity: attached ? 0.6 : 1 },
                      ...pressable(0.98),
                    }}
                  >
                    <Box
                      sx={{
                        width: THUMBNAIL,
                        height: THUMBNAIL,
                        flexShrink: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 1,
                        overflow: "hidden",
                        border: 1,
                        borderColor: "divider",
                      }}
                    >
                      {file.image ? (
                        <AttachmentImage attachment={file} alt="" sx={{ width: THUMBNAIL, height: THUMBNAIL, objectFit: "cover", display: "block" }} />
                      ) : (
                        <AttachmentIcon attachment={file} />
                      )}
                    </Box>
                    <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                      <Typography variant="body2" noWrap title={file.fileName}>
                        {file.fileName}
                      </Typography>
                      <Typography variant="caption" noWrap sx={{ display: "block", color: "text.secondary" }}>
                        {[file.description, formatFileSize(file.sizeBytes)].filter(Boolean).join(" · ")}
                      </Typography>
                    </Box>
                    {addingId === file.id ? (
                      <CircularProgress size={16} aria-label="Adding" />
                    ) : (
                      attached && (
                        <Typography variant="caption" sx={{ color: "text.secondary", flexShrink: 0 }}>
                          On this task
                        </Typography>
                      )
                    )}
                  </ButtonBase>
                </Box>
              );
            })}
          </Box>
        </LoadState>
        <Pager
          page={list.page}
          size={PAGE_SIZE}
          total={list.loading ? 0 : list.total}
          totalPages={list.totalPages}
          shown={list.items.length}
          noun="file"
          onPageChange={list.setPage}
          sx={{ px: 0, pb: 0 }}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddProjectFileDialog;
