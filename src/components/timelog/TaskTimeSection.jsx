import { useState } from "react";
import { Box, Button, IconButton, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ConfirmDialog from "../general/ConfirmDialog";
import LoadState from "../general/LoadState";
import LogTimeDialog from "./LogTimeDialog";
import TaskAllEntries from "./TaskAllEntries";
import { deleteTimeEntry, getTimeSummary, listMyTimeEntries } from "../../api/timeEntriesApi";
import { useAsync } from "../../hooks/useAsync";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { useTimeLogged } from "../../hooks/useTimeLogged";
import { PERMISSIONS } from "../../constants/projects";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { errorCode } from "../../utils/apiError";
import { formatDate, formatMinutes } from "../../utils/format";
import { can } from "../../utils/project";
import { timeEntryLabel, timeTotals } from "../../utils/timeLog";
import { LOADING_DELAY_SX, reveal } from "../../theme/motion";

const PANEL_SX = { mt: 2, border: 1, borderColor: "divider", borderRadius: 2 };

// one own entry: how long and which day, the note as plain text (never HTML or rich text), and edit / delete
const EntryRow = ({ entry, canLog, onEdit, onDelete }) => {
  const label = timeEntryLabel(entry);
  return (
    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, py: 1, borderTop: 1, borderColor: "divider" }}>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="body2">
          <Box component="span" sx={{ fontWeight: 600 }}>
            {formatMinutes(entry.minutes)}
          </Box>
          <Box component="span" sx={{ color: "text.secondary" }}>
            {" "}
            · {formatDate(entry.workDate)}
          </Box>
        </Typography>
        {entry.note && (
          <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {entry.note}
          </Typography>
        )}
      </Box>
      {canLog && (
        <Box sx={{ display: "flex", flexShrink: 0, mt: -0.5 }}>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit ${label}`} onClick={onEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" aria-label={`Delete ${label}`} onClick={onDelete}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
};

// A task's or subtask's "Time tracking" panel (backend time-logging-docs §4), under its details: everyone's total time
// (a parent's split into its own and its subtasks'), Log time, and the caller's own entries, which only they see, with
// edit and delete. `summary.canLog` decides the buttons (LOG_TIME, a member, a writable project and workspace); the
// backend checks again. Nothing is counted here: after any change, here or anywhere else (TIME_LOGGED), the summary and
// the list load again. `onChanged` tells the page its history has a new line.
// With TIME_VIEW_ALL (Project Manager, Product Owner, Scrum Master; PMP-50) a switch under the total offers "All
// entries": everyone's entries of the task and its subtasks, read-only (TaskAllEntries). Everyone else has only their
// own entries and the totals, as before.
const TaskTimeSection = ({ project, task, onChanged }) => {
  const state = useAsync(
    async (signal) => {
      const [summary, entries] = await Promise.all([getTimeSummary(task.id, signal), listMyTimeEntries(task.id, signal)]);
      return { summary, entries };
    },
    [task.id],
    { fallback: "Couldn't load the logged time. Please try again.", messages: TIME_ERROR_MESSAGES },
  );
  useTimeLogged(task.id, state.reload);

  const [editing, setEditing] = useState(null); // { entry } (null entry = new time), while the window is open
  const shownEditing = useLatched(editing);
  const [deleting, setDeleting] = useState(null); // the entry being deleted, while asking
  const shownDeleting = useLatched(deleting);
  const remove = useSubmit(TIME_ERROR_MESSAGES);
  const canViewAll = can(project, PERMISSIONS.TIME_VIEW_ALL);
  const [view, setView] = useState("mine"); // "mine" | "all"

  const saved = () => {
    setEditing(null);
    onChanged?.();
  };

  const confirmDelete = async () => {
    const { ok, error } = await remove.run(() => deleteTimeEntry(task, deleting.id));
    if (ok) {
      setDeleting(null);
      onChanged?.();
    } else if (errorCode(error) === "RESOURCE_NOT_FOUND") {
      state.reload(); // already gone: the list drops it behind the message
    }
  };

  const summary = state.data?.summary;
  const entries = state.data?.entries ?? [];
  const canLog = Boolean(summary?.canLog);
  const totals = timeTotals(summary);

  return (
    <Box sx={PANEL_SX}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, py: 1.25 }}>
        <Typography sx={{ fontWeight: 600, flexGrow: 1 }}>Time tracking</Typography>
        {canLog && (
          <Button size="small" startIcon={<AddIcon />} onClick={() => setEditing({ entry: null })}>
            Log time
          </Button>
        )}
      </Box>

      {state.data ? (
        <Box sx={{ px: 2, pb: 1.5, ...reveal(0) }}>
          <Typography>
            <Box component="span" sx={{ fontWeight: 600 }}>
              {totals.total}
            </Box>{" "}
            logged
          </Typography>
          {totals.breakdown && (
            <Typography variant="body2" color="text.secondary">
              {totals.breakdown}
            </Typography>
          )}

          {canViewAll && (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={view}
              onChange={(_, value) => value && setView(value)}
              aria-label="Which entries"
              sx={{ mt: 1.5 }}
            >
              <ToggleButton value="mine" sx={{ textTransform: "none", fontWeight: 600, px: 1.5 }}>
                Your entries
              </ToggleButton>
              <ToggleButton value="all" sx={{ textTransform: "none", fontWeight: 600, px: 1.5 }}>
                All entries
              </ToggleButton>
            </ToggleButtonGroup>
          )}

          {canViewAll && view === "all" ? (
            <Box sx={{ mt: 1.5 }}>
              {/* a subtask's entry changed here doesn't tell this panel (TIME_LOGGED names the subtask), so its total loads too */}
              <TaskAllEntries
                task={task}
                canLog={canLog}
                onChanged={() => {
                  state.reload();
                  onChanged?.();
                }}
              />
            </Box>
          ) : entries.length > 0 ? (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontWeight: 600, mb: 0.5 }}>
                Your entries
              </Typography>
              <Box sx={{ maxHeight: 320, overflowY: "auto" }}>
                {entries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    entry={entry}
                    canLog={canLog}
                    onEdit={() => setEditing({ entry })}
                    onDelete={() => {
                      remove.clearError();
                      setDeleting(entry);
                    }}
                  />
                ))}
              </Box>
            </Box>
          ) : (
            canLog && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                You haven&apos;t logged time here yet.
              </Typography>
            )
          )}
)
        </Box>
      ) : (
        <Box sx={LOADING_DELAY_SX}>
          <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} />
        </Box>
      )}

      {shownEditing && (
        <LogTimeDialog
          open={Boolean(editing)}
          task={task}
          entry={shownEditing.entry}
          onClose={() => setEditing(null)}
          onSaved={saved}
          onStale={state.reload}
        />
      )}
      {shownDeleting && (
        <ConfirmDialog
          open={Boolean(deleting)}
          tone="danger"
          title="Delete logged time?"
          message={`${timeEntryLabel(shownDeleting)} will be removed from this task's total.`}
          confirmLabel="Delete"
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </Box>
  );
};

export default TaskTimeSection;
