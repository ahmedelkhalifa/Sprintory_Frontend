import { useRef, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from "@mui/material";
import FormField from "../forms/FormField";
import { createTimeEntry, updateTimeEntry } from "../../api/timeEntriesApi";
import { useSubmit } from "../../hooks/useSubmit";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { errorCode } from "../../utils/apiError";
import { formatMinutes } from "../../utils/format";
import { TIME_NOTE_MAX, localIsoDate, parseDuration, timeEntryRequest, timeEntryValues } from "../../utils/timeLog";
import { validateTimeEntry } from "../../utils/validation";

// refusals after which the caller's list or buttons are out of date (the entry is gone, the project became read-only,
// the caller lost the permission): it loads again behind the window, which keeps the message and the typed values
const STALE_CODES = ["RESOURCE_NOT_FOUND", "CONFLICT", "WORKSPACE_ARCHIVED", "ACCESS_DENIED"];

// The one "Log time" window (backend time-logging-docs §4), for the task page, a subtask's page, the task drawer and a
// backlog row: how long (typed, "1h 30m"), which day (today by default, never later) and an optional plain note.
// `entry` = an own entry to edit (PUT replaces every field), null to log new time (POST). `task` is { id, key, title,
// parentTaskId }. Checked here first (validateTimeEntry), under each field; the backend's refusals (the daily 24h
// limit, a rule it checks again, a read-only project) are one message, shown above the buttons, and what was typed
// stays. `onSaved(entry)` after a save, `onStale()` after a refusal that means the caller should load again.
const LogTimeDialog = ({ open = true, task, entry = null, onClose, onSaved, onStale }) => {
  // the user's own day, fixed while the window is open (one left open past midnight still offers the day it showed)
  const [today] = useState(() => localIsoDate());
  const [values, setValues] = useState(() => timeEntryValues(entry, today));
  const [errors, setErrors] = useState({});
  const submit = useSubmit(TIME_ERROR_MESSAGES);
  const durationRef = useRef(null);

  const set = (field) => (e) => {
    const { value } = e.target;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // React passes a submit up through the portal: in the task drawer it would also save the drawer's own form
    e.stopPropagation();
    if (submit.submitting) return;
    const found = validateTimeEntry(values, today);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const body = timeEntryRequest(values);
    const { ok, result, error } = await submit.run(() =>
      entry ? updateTimeEntry(task, entry.id, body) : createTimeEntry(task, body),
    );
    if (ok) {
      onSaved(result);
      return;
    }
    if (STALE_CODES.includes(errorCode(error))) onStale?.();
  };

  // what the typed time means, once it reads as one ("1.5h" → "That's 1h 30m")
  const minutes = parseDuration(values.duration);
  const durationHint = Number.isInteger(minutes) && minutes > 0 ? `That's ${formatMinutes(minutes)}` : "Like 1h 30m, 90m or 1.5h";

  return (
    <Dialog
      open={open}
      onClose={submit.submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      // once it has grown in: autoFocus loses to the dialog's own focus handling (like ColumnFieldDialog)
      slotProps={{ transition: { onEntered: () => durationRef.current?.focus() } }}
    >
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontWeight: 700, pb: 0.5 }}>{entry ? "Edit logged time" : "Log time"}</DialogTitle>
        <DialogContent>
          {task.key && (
            <Typography variant="body2" color="text.secondary" noWrap sx={{ mb: 2 }}>
              {task.key} · {task.title}
            </Typography>
          )}
          <Stack spacing={2}>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
              <FormField
                id="time-duration"
                label="Time spent"
                required
                inputRef={durationRef}
                value={values.duration}
                onChange={set("duration")}
                placeholder="1h 30m"
                error={Boolean(errors.duration)}
                helperText={errors.duration || durationHint}
                slotProps={{ htmlInput: { autoComplete: "off" } }}
              />
              <FormField
                id="time-date"
                label="Date"
                type="date"
                required
                value={values.workDate}
                onChange={set("workDate")}
                error={Boolean(errors.workDate)}
                helperText={errors.workDate || (values.workDate === today ? "Today" : " ")}
                slotProps={{ htmlInput: { max: today } }}
              />
            </Box>
            <FormField
              id="time-note"
              label="Note"
              multiline
              minRows={2}
              value={values.note}
              onChange={set("note")}
              placeholder="What did you work on? (optional)"
              error={Boolean(errors.note)}
              helperText={errors.note || `${values.note.length} / ${TIME_NOTE_MAX}`}
              slotProps={{ htmlInput: { maxLength: TIME_NOTE_MAX } }}
            />
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting}>
            {entry ? "Save" : "Log time"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default LogTimeDialog;
