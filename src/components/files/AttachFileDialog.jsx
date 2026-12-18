import { useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { attachProjectFile } from "../../api/projectFilesApi";
import { listTasks } from "../../api/tasksApi";
import { listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { usePagedList } from "../../hooks/usePagedList";
import { useSubmit } from "../../hooks/useSubmit";
import { PROJECT_FILE_ERROR_MESSAGES } from "../../constants/tasks";
import { MAX_ATTACH_TASKS, attachableSprints } from "../../utils/projectFile";

const SPRINT_STATE = { ACTIVE: "active", PLANNED: "planned" };

// Attach a project file to tasks without uploading it again (§3.7): chosen tasks (searched on the server, up to 100),
// or in Scrum every top-level task of a planned or active sprint as it is now (tasks added later don't get it).
// Tasks that already have it are skipped and counted; `onAttached(result)` gets { attached, alreadyAttached }.
const AttachFileDialog = ({ open = true, project, file, onClose, onAttached }) => {
  const scrum = project.template === "SCRUM";
  const [mode, setMode] = useState("tasks");
  const [picked, setPicked] = useState([]);
  const [sprintId, setSprintId] = useState("");
  const submit = useSubmit(PROJECT_FILE_ERROR_MESSAGES);
  const candidates = usePagedList((params, signal) => listTasks(project.id, params, signal), [project.id], {
    enabled: mode === "tasks",
    size: 20,
  });
  const sprints = useAsync((signal) => listSprints(project.id, signal), [project.id], {
    enabled: scrum,
    fallback: "Couldn't load the sprints.",
  });
  const sprintOptions = attachableSprints(sprints.data ?? []);
  const full = picked.length >= MAX_ATTACH_TASKS;
  const ready = mode === "tasks" ? picked.length > 0 : Boolean(sprintId);

  const close = () => {
    if (!submit.submitting) onClose();
  };

  const save = async (event) => {
    event.preventDefault();
    if (!ready) return;
    const body = mode === "tasks" ? { taskIds: picked.map((task) => task.id) } : { sprintId: Number(sprintId) };
    const { ok, result } = await submit.run(() => attachProjectFile(file.id, body));
    if (ok) onAttached(result);
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <Box component="form" noValidate onSubmit={save}>
        <DialogTitle sx={{ pb: 0.5 }}>Attach to tasks</DialogTitle>
        <DialogContent>
          <Typography variant="body2" noWrap title={file.fileName} sx={{ color: "text.secondary", mb: 2 }}>
            {file.fileName} shows in each task's attachments, without being uploaded again.
          </Typography>

          {scrum && (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mode}
              aria-label="Attach to"
              onChange={(_, value) => {
                if (!value) return;
                setMode(value);
                submit.clearError();
              }}
              sx={{ mb: 2 }}
            >
              <ToggleButton value="tasks" sx={{ px: 1.5 }}>Chosen tasks</ToggleButton>
              <ToggleButton value="sprint" sx={{ px: 1.5 }}>A sprint</ToggleButton>
            </ToggleButtonGroup>
          )}

          {mode === "tasks" ? (
            <Autocomplete
              multiple
              value={picked}
              onChange={(_, next) => {
                setPicked(next.slice(0, MAX_ATTACH_TASKS));
                submit.clearError();
              }}
              onInputChange={(_, text, reason) => reason === "input" && candidates.setSearch(text)}
              options={candidates.items}
              filterOptions={(list) => list} // the server already searched
              getOptionLabel={(task) => `${task.key} ${task.title}`}
              getOptionDisabled={(task) => full && !picked.some((p) => p.id === task.id)}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              loading={candidates.loading}
              noOptionsText={candidates.search ? "No tasks match" : "No tasks in this project"}
              renderValue={(value, getItemProps) =>
                value.map((task, index) => {
                  const { key, ...props } = getItemProps({ index });
                  return <Chip key={key} {...props} size="small" label={task.key} title={task.title} />;
                })
              }
              renderOption={({ key, ...props }, task) => (
                <Box component="li" key={key} {...props} sx={{ display: "flex", gap: 1.25 }}>
                  <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 600, flexShrink: 0 }}>
                    {task.key}
                  </Typography>
                  <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
                    {task.title}
                  </Typography>
                </Box>
              )}
              renderInput={(params) => (
                <TextField
                  {...params}
                  autoFocus
                  size="small"
                  label="Tasks"
                  placeholder={picked.length ? "" : "Search by title or key"}
                  helperText={full ? `At most ${MAX_ATTACH_TASKS} tasks at once.` : " "}
                />
              )}
            />
          ) : (
            <>
              <TextField
                select
                fullWidth
                size="small"
                label="Sprint"
                value={sprintId}
                onChange={(event) => {
                  setSprintId(event.target.value);
                  submit.clearError();
                }}
                disabled={!sprints.data}
                error={Boolean(sprints.error)}
                helperText={sprints.error || (sprints.data && sprintOptions.length === 0 ? "No planned or active sprints." : " ")}
              >
                {sprintOptions.map((sprint) => (
                  <MenuItem key={sprint.id} value={String(sprint.id)}>
                    {sprint.name}
                    <Box component="span" sx={{ ml: 1, color: "text.secondary" }}>
                      {SPRINT_STATE[sprint.status]} · {sprint.taskIds?.length ?? 0} tasks
                    </Box>
                  </MenuItem>
                ))}
              </TextField>
              <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                It goes on the sprint&apos;s tasks as they are now. Tasks added to the sprint later won&apos;t get it, and
                any task can remove it again.
              </Typography>
            </>
          )}

          {submit.error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {submit.error}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={close} disabled={submit.submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting} disabled={!ready}>
            {mode === "tasks" && picked.length > 1 ? `Attach to ${picked.length} tasks` : "Attach"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default AttachFileDialog;
