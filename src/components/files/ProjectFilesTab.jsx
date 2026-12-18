import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Alert, Box, Button, ButtonBase, LinearProgress, MenuItem, Paper, Snackbar, TextField, Typography } from "@mui/material";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import FileTable from "./FileTable";
import EditFileDialog from "./EditFileDialog";
import AttachFileDialog from "./AttachFileDialog";
import FileTasksDialog from "./FileTasksDialog";
import DeleteFileDialog from "./DeleteFileDialog";
import AttachmentViewer from "../tasks/attachments/AttachmentViewer";
import SlackFilesNotice from "../integrations/SlackFilesNotice";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import SearchField from "../general/SearchField";
import { deleteProjectFile, downloadProjectFile, listProjectFiles, uploadProjectFiles } from "../../api/projectFilesApi";
import { usePagedList } from "../../hooks/usePagedList";
import { useSubmit } from "../../hooks/useSubmit";
import { useLatched } from "../../hooks/useLatched";
import { PERMISSIONS } from "../../constants/projects";
import { PROJECT_FILE_ERROR_MESSAGES } from "../../constants/tasks";
import { ATTACHMENT_ACCEPT, MAX_ATTACHMENT_FILES, MAX_ATTACHMENT_MB } from "../../utils/attachment";
import { errorCode, errorMessage } from "../../utils/apiError";
import { attachResultText, PROJECT_FILE_ORDERS } from "../../utils/projectFile";
import { can } from "../../utils/project";
import { saveBlob } from "../../utils/download";
import { validateAttachments } from "../../utils/validation";
import { pressable, reveal } from "../../theme/motion";

const PAGE_SIZE = 20;

// only files count as a drop, not e.g. selected text
const carriesFiles = (event) => event.dataTransfer.types.includes("Files");

// The project's Files tab (R25, project-files-docs.md): files that belong to the project, searched and ordered on the
// server, 20 a page. Members with EDIT_TASKS upload (button or drop, 5 × 20 MB, checked first like task attachments)
// and attach a file to tasks or a sprint; a file's own `canEdit` (its uploader, the Project Manager) renames and
// deletes it. A completed or archived project, or an archived workspace, only lists and downloads (`writable`). The
// header's "Upload file" comes here with router state `upload`, which opens the file picker.
const ProjectFilesTab = ({ workspace, project, writable }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [order, setOrder] = useState("NEWEST");
  const list = usePagedList((params, signal) => listProjectFiles(project.id, { ...params, order }, signal), [project.id, order], {
    size: PAGE_SIZE,
    fallback: "Couldn't load the files. Please try again.",
    messages: PROJECT_FILE_ERROR_MESSAGES,
  });
  const canUpload = can(project, PERMISSIONS.EDIT_TASKS) && writable;

  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastText = useLatched(toast); // the words stay while it slides away
  // one window at a time: { type: "view" | "edit" | "attach" | "tasks" | "delete", file }
  const [dialog, setDialog] = useState(null);
  const shown = useLatched(dialog);
  const upload = useSubmit(PROJECT_FILE_ERROR_MESSAGES);
  const remove = useSubmit(PROJECT_FILE_ERROR_MESSAGES);
  const fileInput = useRef(null);

  // "Upload file" in the header's menu: open the picker once, then forget the request
  const wantsUpload = Boolean(location.state?.upload);
  useEffect(() => {
    if (!wantsUpload) return;
    if (canUpload) fileInput.current?.click();
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [wantsUpload, canUpload, navigate, location.pathname, location.search]);

  const error = problem || upload.error;
  const clearError = () => {
    setProblem("");
    upload.clearError();
  };
  const close = () => {
    setDialog(null);
    remove.clearError();
  };

  const send = async (files) => {
    if (upload.submitting || files.length === 0) return;
    clearError();
    const found = validateAttachments(files);
    if (found.files) {
      setProblem(found.files);
      return;
    }
    setProgress(0);
    const { ok, result } = await upload.run(() => uploadProjectFiles(project.id, files, setProgress));
    if (!ok) return;
    // the new files are the newest: show them
    if (order !== "NEWEST") setOrder("NEWEST");
    list.setSearch("");
    list.setPage(0);
    list.reload();
    setToast(result.length === 1 ? `Uploaded ${result[0].fileName}.` : `Uploaded ${result.length} files.`);
  };

  const download = async (file) => {
    setProblem("");
    setDownloadingId(file.id);
    try {
      saveBlob(await downloadProjectFile(file.id), file.fileName);
    } catch (err) {
      setDialog(null); // the message is on the page, behind the viewer
      setProblem(errorMessage(err, "Couldn't download the file. Please try again.", PROJECT_FILE_ERROR_MESSAGES));
      if (errorCode(err) === "RESOURCE_NOT_FOUND") list.reload();
    } finally {
      setDownloadingId(null);
    }
  };

  const confirmDelete = async () => {
    const { ok, error: failure } = await remove.run(() => deleteProjectFile(dialog.file.id));
    // already deleted by someone else: what the user asked for has happened
    if (!ok && errorCode(failure) !== "RESOURCE_NOT_FOUND") return;
    setToast(`Deleted ${dialog.file.fileName}.`);
    close();
    list.reload();
  };

  const dropProps = canUpload && {
    onDragOver: (event) => {
      if (!carriesFiles(event)) return;
      event.preventDefault(); // or the browser opens the file instead of dropping it here
      setDragging(true);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop: (event) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      setDragging(false);
      send([...event.dataTransfer.files]);
    },
  };

  const searching = Boolean(list.search.trim());
  const empty = !list.loading && !list.error && list.items.length === 0;

  return (
    <Box sx={reveal(0)}>
      <Paper
        elevation={0}
        {...dropProps}
        sx={{
          border: 1,
          borderColor: "divider",
          outline: dragging ? 2 : 0,
          outlineStyle: "dashed",
          outlineColor: "primary.main",
          outlineOffset: 4,
        }}
      >
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, px: { xs: 2, sm: 3 }, py: 2 }}>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="h6" component="h2">
              Files
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              The project&apos;s documents. Any task can use them without uploading them again.
            </Typography>
          </Box>
          <SearchField value={list.search} onChange={list.setSearch} placeholder="Search files" sx={{ width: { xs: "100%", sm: 220 } }} />
          <TextField
            select
            size="small"
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            slotProps={{ htmlInput: { "aria-label": "Order" } }}
            sx={{ minWidth: 150, flex: { xs: "1 1 auto", sm: "0 0 auto" } }}
          >
            {PROJECT_FILE_ORDERS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          {canUpload && (
            <Button
              variant="contained"
              startIcon={<UploadFileOutlinedIcon />}
              onClick={() => fileInput.current.click()}
              disabled={upload.submitting}
              sx={{ flexShrink: 0 }}
            >
              Upload
            </Button>
          )}
        </Box>

        {canUpload && (
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept={ATTACHMENT_ACCEPT}
            onChange={(event) => {
              send([...event.target.files]);
              event.target.value = ""; // so the same file can be picked again after a refusal
            }}
          />
        )}

        {/* who uploads should know first when new files are also copied to Slack (slack-docs.md §12.1) */}
        {canUpload && <SlackFilesNotice projectId={project.id} sx={{ mx: { xs: 2, sm: 3 }, mb: 2 }} />}

        {(upload.submitting || error) && (
          <Box sx={{ px: { xs: 2, sm: 3 }, pb: 2 }}>
            {upload.submitting && (
              <Box role="status">
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Uploading...
                </Typography>
                {/* once everything is sent the backend still checks and compresses the files */}
                <LinearProgress variant={progress < 1 ? "determinate" : "indeterminate"} value={progress * 100} aria-label="Uploading files" />
              </Box>
            )}
            {error && (
              <Alert severity="error" onClose={clearError}>
                {error}
              </Alert>
            )}
          </Box>
        )}

        <Box sx={{ borderTop: 1, borderColor: "divider" }}>
          {list.loading || list.error ? (
            <LoadState loading={list.loading} error={list.error} onRetry={list.reload} rows={3} />
          ) : empty && !searching && canUpload ? (
            <Box sx={{ p: { xs: 2, sm: 3 } }}>
              <ButtonBase
                onClick={() => fileInput.current.click()}
                disabled={upload.submitting}
                sx={{
                  display: "block",
                  width: "100%",
                  p: 4,
                  textAlign: "center",
                  border: 1,
                  borderStyle: "dashed",
                  borderColor: "divider",
                  borderRadius: 2,
                  ...pressable(0.98),
                }}
              >
                <Typography variant="body2">
                  Drop files here, or{" "}
                  <Box component="span" sx={{ color: "navActive.text", fontWeight: 600 }}>
                    browse
                  </Box>
                </Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Up to {MAX_ATTACHMENT_FILES} files at once, {MAX_ATTACHMENT_MB} MB each
                </Typography>
              </ButtonBase>
            </Box>
          ) : empty ? (
            <Typography variant="body2" sx={{ color: "text.secondary", p: { xs: 2, sm: 3 } }}>
              {searching ? `No files match "${list.search.trim()}".` : "No files yet."}
            </Typography>
          ) : (
            <FileTable
              files={list.items}
              writable={writable}
              canAttach={canUpload}
              downloadingId={downloadingId}
              onView={(file) => setDialog({ type: "view", file })}
              onDownload={download}
              onShowTasks={(file) => setDialog({ type: "tasks", file })}
              onAttach={(file) => setDialog({ type: "attach", file })}
              onEdit={(file) => setDialog({ type: "edit", file })}
              onDelete={(file) => setDialog({ type: "delete", file })}
            />
          )}
        </Box>
        <Pager
          page={list.page}
          size={PAGE_SIZE}
          total={list.loading ? 0 : list.total}
          totalPages={list.totalPages}
          shown={list.items.length}
          noun="file"
          onPageChange={list.setPage}
        />
      </Paper>

      {shown?.type === "view" && (
        <AttachmentViewer
          open={dialog?.type === "view"}
          attachment={shown.file}
          downloading={downloadingId === shown.file.id}
          onDownload={() => download(shown.file)}
          onClose={close}
        />
      )}
      {shown?.type === "tasks" && (
        <FileTasksDialog open={dialog?.type === "tasks"} workspace={workspace} project={project} file={shown.file} onClose={close} />
      )}
      {shown?.type === "edit" && (
        <EditFileDialog
          key={shown.file.id}
          open={dialog?.type === "edit"}
          file={shown.file}
          onClose={close}
          onSaved={(updated) => {
            close();
            list.reload();
            setToast(`Saved as ${updated.fileName}.`);
          }}
        />
      )}
      {shown?.type === "attach" && (
        <AttachFileDialog
          key={shown.file.id}
          open={dialog?.type === "attach"}
          project={project}
          file={shown.file}
          onClose={close}
          onAttached={(result) => {
            close();
            list.reload();
            setToast(attachResultText(result));
          }}
        />
      )}
      {shown?.type === "delete" && (
        <DeleteFileDialog
          key={shown.file.id}
          open={dialog?.type === "delete"}
          file={shown.file}
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmDelete}
          onClose={close}
        />
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)}>
          {toastText}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ProjectFilesTab;
