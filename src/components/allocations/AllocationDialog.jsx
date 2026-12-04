import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import FormField from "../forms/FormField";
import { createAllocation, getAllocationLoad, updateAllocation } from "../../api/allocationsApi";
import { useSubmit } from "../../hooks/useSubmit";
import { isAbort } from "../../utils/apiError";
import { localIsoDate } from "../../utils/timeLog";
import {
  ALLOCATION_ERROR_MESSAGES,
  ALLOCATION_LOAD_DELAY_MS,
  ALLOCATION_NOTE_MAX,
  allocationFormValues,
  allocationLoadLine,
  allocationLoadParams,
  allocationRequest,
  allocationUpdateRequest,
  allocationWarningText,
  validateAllocation,
} from "../../utils/allocation";

// The live check under the fields (§7.3): the person's peak total across the workspace as if this were saved, and
// the task-share warnings. Neither blocks Save. Other projects are only a sum: the API never names them
const LoadSummary = ({ load, loading, error, name, isTask }) => {
  if (error) return <Typography variant="body2" color="text.secondary">{error}</Typography>;
  if (!load) {
    return (
      <Typography variant="body2" color="text.secondary">
        {loading ? "Checking the total…" : "Fill in the person, percent and dates to see the total."}
      </Typography>
    );
  }
  const line = allocationLoadLine(load);
  const warnings = (load.warnings ?? []).map((warning) => allocationWarningText(warning, name)).filter(Boolean);
  return (
    <Stack spacing={1} aria-live="polite" sx={{ opacity: loading ? 0.6 : 1 }}>
      {/* a task allocation is part of the project share, so its line shows the project allocation it falls in */}
      <Alert severity={line.over ? "warning" : "info"} icon={false} sx={{ py: 0.25 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {line.text}
        </Typography>
        {(line.on || line.over || isTask) && (
          <Typography variant="body2" color="text.secondary">
            {[
              line.on && `Peak ${line.on}.`,
              line.over && "Over 100%: you can still save.",
              isTask && "Task allocations are part of the project allocation and don't add to the total.",
            ]
              .filter(Boolean)
              .join(" ")}
          </Typography>
        )}
      </Alert>
      {warnings.map((text) => (
        <Alert key={text} severity="warning" sx={{ py: 0.25 }}>
          {text}
        </Alert>
      ))}
    </Stack>
  );
};

// Allocate a person (POST) or edit an allocation (PUT), for the project or, with `task`, for that task (fixed).
// `people` are the page's rows ({ user }): never a Viewer. `userId` presets the person (a row's Allocate). The
// person and the task of an existing allocation never change. onSaved({ allocation, warnings }) after a save.
const AllocationDialog = ({ open = true, projectId, people = [], allocation = null, userId = null, task = null, onClose, onSaved }) => {
  const isEdit = Boolean(allocation);
  const fixedTask = allocation?.task ?? (task ? { id: task.id, key: task.key, title: task.title } : null);
  const [values, setValues] = useState(() => allocationFormValues({ allocation, userId, task, today: localIsoDate() }));
  const [errors, setErrors] = useState({});
  const [overlap, setOverlap] = useState("");
  const [check, setCheck] = useState({ key: null, load: null, error: "" });
  const submit = useSubmit(ALLOCATION_ERROR_MESSAGES);

  const personName =
    allocation?.user.name ?? people.find((person) => person.user.id === Number(values.userId))?.user.name ?? "This person";

  // the load check, as the window's values change (not the note): debounced, an older answer is dropped
  const params = useMemo(
    () => allocationLoadParams(values, { taskId: fixedTask?.id ?? null, excludeAllocationId: allocation?.id ?? null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the note doesn't change the load
    [values.userId, values.percent, values.startDate, values.endDate, values.untilFurtherNotice, fixedTask?.id, allocation?.id],
  );
  const paramsKey = params ? JSON.stringify(params) : null;
  useEffect(() => {
    if (!paramsKey) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getAllocationLoad(projectId, JSON.parse(paramsKey), controller.signal)
        .then((load) => setCheck({ key: paramsKey, load, error: "" }))
        .catch((err) => {
          if (isAbort(err)) return;
          const message = err?.response?.data?.message ?? "Couldn't check the total.";
          setCheck({ key: paramsKey, load: null, error: message });
        });
    }, ALLOCATION_LOAD_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [projectId, paramsKey]);
  const checkCurrent = paramsKey !== null && check.key === paramsKey;
  // the last answer stays (faded) while a new one is on its way, so the line doesn't jump
  const shownLoad = paramsKey ? check.load : null;

  const change = (field) => (event) => {
    const value = field === "untilFurtherNotice" ? event.target.checked : event.target.value;
    const ticked = field === "untilFurtherNotice";
    // ticking Until further notice clears the end date and its error
    setValues((prev) => ({ ...prev, [field]: value, ...(ticked && value && { endDate: "" }) }));
    setErrors((prev) => ({ ...prev, [field]: "", ...(ticked && { endDate: "" }) }));
    setOverlap("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validateAllocation(values, { needsUser: !isEdit });
    setErrors(found);
    setOverlap("");
    if (Object.keys(found).length > 0) return;

    const { ok, result, error } = await submit.run(() =>
      isEdit
        ? updateAllocation(projectId, allocation.id, allocationUpdateRequest(values))
        : createAllocation(projectId, allocationRequest(values, fixedTask?.id ?? null)),
    );
    if (ok) {
      onSaved({ ...result, name: personName });
      return;
    }
    const data = error?.response?.data;
    if (data?.code === "VALIDATION_ERROR" && data.fieldErrors) {
      setErrors(data.fieldErrors);
      submit.clearError();
    } else if (data?.code === "ALLOCATION_OVERLAP") {
      // the message names the existing allocation; the window stays open to change the dates
      setOverlap(data.message);
      submit.clearError();
    }
  };

  const title = isEdit ? "Edit allocation" : fixedTask ? "Allocate to task" : "Allocate";

  return (
    <Dialog open={open} onClose={submit.submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle sx={{ pb: 0.5 }}>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {fixedTask && (
              <Typography variant="body2" color="text.secondary">
                {fixedTask.key} · {fixedTask.title}
              </Typography>
            )}
            {isEdit ? (
              <Typography variant="body2">
                <Box component="span" sx={{ color: "text.secondary" }}>Person: </Box>
                {personName}
              </Typography>
            ) : (
              <FormField
                id="allocation-person"
                label="Person"
                select
                required
                value={values.userId}
                onChange={change("userId")}
                error={Boolean(errors.userId)}
                helperText={errors.userId || (people.length === 0 ? "No one in this project can be allocated." : undefined)}
                // the label above can't name a select's button, so the button gets its own name
                slotProps={{ select: { SelectDisplayProps: { "aria-label": "Person" } } }}
              >
                {people.map((person) => (
                  <MenuItem key={person.user.id} value={person.user.id}>
                    {person.user.name}
                  </MenuItem>
                ))}
              </FormField>
            )}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "120px 1fr 1fr" }, gap: 2, alignItems: "start" }}>
              <FormField
                id="allocation-percent"
                label="Percent"
                type="number"
                required
                value={values.percent}
                onChange={change("percent")}
                error={Boolean(errors.percent)}
                helperText={errors.percent || "of full time"}
                endAdornment={<InputAdornment position="end">%</InputAdornment>}
                slotProps={{ htmlInput: { min: 1, max: 100, step: 1, inputMode: "numeric" } }}
              />
              <FormField
                id="allocation-start"
                label="Start date"
                type="date"
                required
                value={values.startDate}
                onChange={change("startDate")}
                error={Boolean(errors.startDate)}
                helperText={errors.startDate || " "}
              />
              <FormField
                id="allocation-end"
                label="End date"
                type="date"
                value={values.endDate}
                disabled={values.untilFurtherNotice}
                onChange={change("endDate")}
                error={Boolean(errors.endDate)}
                helperText={errors.endDate || " "}
                slotProps={{ htmlInput: { min: values.startDate || undefined } }}
              />
            </Box>
            <FormControlLabel
              sx={{ mt: "-8px !important" }}
              control={<Checkbox checked={values.untilFurtherNotice} onChange={change("untilFurtherNotice")} />}
              label="Until further notice (no end date)"
            />
            <FormField
              id="allocation-note"
              label="Note"
              placeholder="Optional, e.g. Release crunch"
              multiline
              minRows={2}
              value={values.note}
              onChange={change("note")}
              error={Boolean(errors.note)}
              helperText={errors.note || `${values.note.length} / ${ALLOCATION_NOTE_MAX}`}
              slotProps={{ htmlInput: { maxLength: ALLOCATION_NOTE_MAX } }}
            />
            <LoadSummary
              load={shownLoad}
              loading={paramsKey !== null && !checkCurrent}
              error={checkCurrent ? check.error : ""}
              name={personName}
              isTask={Boolean(fixedTask)}
            />
            {overlap && <Alert severity="error">{overlap}</Alert>}
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting}>
            {isEdit ? "Save" : "Allocate"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default AllocationDialog;
