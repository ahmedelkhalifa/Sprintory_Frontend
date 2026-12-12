import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import ConfirmDialog from "../general/ConfirmDialog";
import ToneDialogTitle from "../general/ToneDialogTitle";
import { archiveProject, completeProject, reopenProject, restoreProject } from "../../api/projectsApi";
import { useSubmit } from "../../hooks/useSubmit";
import {
  ARCHIVE_REASON_MAX,
  LESSONS_LEARNED_MAX,
  OPEN_TASKS,
  PROJECT_ERROR_MESSAGES,
  PROJECT_STATUS,
} from "../../constants/projects";
import { errorCode } from "../../utils/apiError";
import { restoreTarget } from "../../utils/project";

// the plain confirmations: what each one says and does
const CONFIRMATIONS = {
  restore: {
    title: (name) => `Restore "${name}"?`,
    message: (project) =>
      restoreTarget(project) === PROJECT_STATUS.COMPLETED
        ? "It returns to Completed: still read-only, with its closure summary."
        : "It becomes active again, and its members can work on it.",
    confirmLabel: "Restore",
    run: (project) => restoreProject(project.id),
  },
  reopen: {
    title: (name) => `Reopen "${name}"?`,
    message: () =>
      "It becomes active and editable again. Tasks closed as Won't do go back to their workflow state, the closure summary " +
      "is kept, and handover packages that were built stop working.",
    confirmLabel: "Reopen",
    run: (project) => reopenProject(project.id),
  },
};

// a refused lifecycle change: the backend's own text ("Complete the active sprint first."). Any other conflict means
// the project changed under us, so the page loads it again (`onStale`) and the text stays in the window
const useLifecycleSubmit = (onStale) => {
  const submit = useSubmit(PROJECT_ERROR_MESSAGES);
  const run = async (action) => {
    const result = await submit.run(action);
    if (!result.ok && errorCode(result.error) === "CONFLICT") onStale?.();
    return result;
  };
  return { ...submit, run };
};

// Complete: how to treat the open tasks (required) and the PM's "Lessons learned", which freeze into the closure summary
const CompleteDialog = ({ open, project, onClose, onDone, onStale }) => {
  const submit = useLifecycleSubmit(onStale);
  const [openTasks, setOpenTasks] = useState("");
  const [lessons, setLessons] = useState("");
  const scrum = project.template === "SCRUM";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!openTasks || submit.submitting) return;
    const { ok } = await submit.run(() =>
      completeProject(project.id, { openTasks, lessonsLearned: lessons.trim() || undefined }),
    );
    if (ok) onDone();
  };

  return (
    <Dialog open={open} onClose={submit.submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <ToneDialogTitle tone="warning" Icon={TaskAltOutlinedIcon}>
          Complete "{project.name}"?
        </ToneDialogTitle>
        <DialogContent>
          <Stack spacing={2.5}>
            <Typography color="text.secondary">
              The project becomes read-only for everyone. A closure summary is saved and never changes afterwards; you can
              reopen the project later.{scrum && " Complete the active sprint first, if there is one."}
            </Typography>
            <FormControl>
              <FormLabel id="complete-open-tasks" required>
                Open tasks
              </FormLabel>
              <RadioGroup
                aria-labelledby="complete-open-tasks"
                value={openTasks}
                onChange={(e) => setOpenTasks(e.target.value)}
              >
                <FormControlLabel
                  value={OPEN_TASKS.LEAVE_OPEN}
                  control={<Radio />}
                  label="Leave them as they are (listed as not delivered)"
                />
                <FormControlLabel
                  value={OPEN_TASKS.CLOSE_AS_WONT_DO}
                  control={<Radio />}
                  label="Close them all as Won't do"
                />
              </RadioGroup>
            </FormControl>
            <TextField
              label="Lessons learned"
              value={lessons}
              onChange={(e) => setLessons(e.target.value)}
              multiline
              minRows={3}
              helperText={`Optional. ${lessons.length} / ${LESSONS_LEARNED_MAX}`}
              slotProps={{ htmlInput: { maxLength: LESSONS_LEARNED_MAX } }}
            />
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="warning" loading={submit.submitting} disabled={!openTasks}>
            Complete project
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

// Archive: an optional reason, shown on the project and in the audit log
const ArchiveDialog = ({ open, project, onClose, onDone, onStale }) => {
  const submit = useLifecycleSubmit(onStale);
  const [reason, setReason] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submit.submitting) return;
    const { ok } = await submit.run(() => archiveProject(project.id, { reason: reason.trim() }));
    if (ok) onDone();
  };

  return (
    <Dialog open={open} onClose={submit.submitting ? undefined : onClose} maxWidth="xs" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <ToneDialogTitle tone="warning" Icon={ArchiveOutlinedIcon}>
          Archive "{project.name}"?
        </ToneDialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <DialogContentText>
              It becomes read-only and is hidden from the project list (show it with the Archived tab). Open tasks stay as
              they are{project.status === PROJECT_STATUS.COMPLETED ? "" : ", and no closure summary is saved"}. You can
              restore it at any time.
            </DialogContentText>
            <TextField
              label="Reason"
              placeholder="e.g. Paused, Cancelled"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              autoFocus
              helperText={`Optional. ${reason.length} / ${ARCHIVE_REASON_MAX}`}
              slotProps={{ htmlInput: { maxLength: ARCHIVE_REASON_MAX } }}
            />
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="warning" loading={submit.submitting}>
            Archive
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

const Confirmation = ({ open, action, project, onClose, onDone, onStale }) => {
  const submit = useLifecycleSubmit(onStale);
  const { title, message, confirmLabel, run } = CONFIRMATIONS[action];

  const handleConfirm = async () => {
    const { ok } = await submit.run(() => run(project));
    if (ok) onDone();
  };

  return (
    <ConfirmDialog
      open={open}
      title={title(project.name)}
      message={message(project)}
      confirmLabel={confirmLabel}
      loading={submit.submitting}
      error={submit.error}
      onConfirm={handleConfirm}
      onClose={onClose}
    />
  );
};

// The window for one lifecycle change of a project (PMP-63): `action` is complete, archive, restore or reopen.
// `onDone` runs after it worked; `onStale` when the backend says the state is not what the page thought (409).
const ProjectStatusDialog = ({ open = true, action, project, onClose, onDone, onStale }) => {
  const props = { open, project, onClose, onDone, onStale };
  if (action === "complete") return <CompleteDialog {...props} />;
  if (action === "archive") return <ArchiveDialog {...props} />;
  return <Confirmation {...props} action={action} />;
};

export default ProjectStatusDialog;
