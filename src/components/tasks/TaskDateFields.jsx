import { useRef, useState } from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import { formatDate } from "../../utils/format";
import { scheduleSummary } from "../../utils/task";
import { localIsoDate } from "../../utils/timeLog";
import { hoverTransition, pressable } from "../../theme/motion";

// the backend takes years 0001–9999
const DATE_MIN = "0001-01-01";
const DATE_MAX = "9999-12-31";

// One date as a box, "Start date / 📅 Dec 3, 2026" (or "Not set"). Editable, a click (or Enter) opens the browser's
// date picker on a hidden date input under the box; `onChange("YYYY-MM-DD" | "")`.
const DateBox = ({ id, label, value, editable, disabled, error, onChange }) => {
  const input = useRef(null);

  const open = () => {
    try {
      input.current.showPicker();
    } catch {
      input.current.focus(); // a browser without showPicker: the input takes the typing
    }
  };

  const content = (
    <>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.4 }}>
        {label}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
        <CalendarTodayOutlinedIcon sx={{ fontSize: 15, color: "text.secondary" }} />
        <Typography variant="body2" noWrap color={value ? "text.primary" : "text.secondary"}>
          {formatDate(value) || "Not set"}
        </Typography>
      </Box>
    </>
  );
  const boxSx = {
    display: "block",
    width: "100%",
    textAlign: "left",
    px: 1.5,
    py: 0.75,
    border: 1,
    borderColor: error ? "error.main" : "divider",
    borderRadius: 1.5,
  };

  if (!editable) return <Box sx={boxSx}>{content}</Box>;

  return (
    <Box sx={{ position: "relative" }}>
      <ButtonBase
        id={id}
        disabled={disabled}
        onClick={open}
        aria-label={`${label}: ${formatDate(value) || "not set"}`}
        sx={{
          ...boxSx,
          ...pressable(0.98, hoverTransition("border-color")),
          "&:hover": { borderColor: error ? "error.main" : "text.disabled" },
          "&:focus-visible": { borderColor: "primary.main", outline: 1, outlineColor: "primary.main" },
        }}
      >
        {content}
      </ButtonBase>
      {/* only for the picker, which opens under the box */}
      <Box
        component="input"
        ref={input}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={value}
        min={DATE_MIN}
        max={DATE_MAX}
        onChange={(e) => onChange(e.target.value)}
        sx={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 0, p: 0, border: 0, opacity: 0, pointerEvents: "none" }}
      />
    </Box>
  );
};

// A task's Schedule (PMP-48, backend schedule-docs §1): Start date and Due date side by side, and "7 days · due in
// 9 days" under them. The two dates are one pair: both or neither, the due date on or after the start. So the first
// date picked waits (with a hint) for the other, and the pair is saved once both are set or both cleared; an invalid
// pair stays, with validateTask's error under the date to fix. Clear dates removes both. `onSave({ startDate,
// dueDate })` is the view's saveFields; without `canEdit` (a Viewer, a read-only project) the boxes don't open.
// `pending` is a pair the backend wants confirmed (a schedule conflict): shown until it's saved or cancelled.
const TaskDateFields = ({ task, canEdit, disabled, errors, onEdit, onSave, pending, readOnlyNote }) => {
  const [draft, setDraft] = useState(null); // { startDate, dueDate } while one date waits for the other
  const shown = pending?.startDate && pending?.dueDate ? pending : task;
  const values = draft ?? { startDate: shown.startDate ?? "", dueDate: shown.dueDate ?? "" };
  const hasDates = Boolean(task.startDate || task.dueDate);
  const waiting = Boolean(values.startDate) !== Boolean(values.dueDate);

  const save = async (next) => {
    const { ok, invalid } = await onSave(next);
    // keep an invalid pair to fix; after a refusal show the task's dates again
    if (ok || !invalid) setDraft(null);
  };

  const change = (field) => (value) => {
    const next = { ...values, [field]: value };
    onEdit("startDate");
    onEdit("dueDate");
    setDraft(next);
    if (Boolean(next.startDate) === Boolean(next.dueDate)) save(next);
  };

  const clear = () => {
    if (hasDates) save({ startDate: "", dueDate: "" });
    else setDraft(null);
  };

  const summary = !waiting && !errors.startDate && !errors.dueDate && scheduleSummary(values.startDate, values.dueDate, localIsoDate());
  const box = (name, label) => (
    <Box>
      <DateBox
        id={name === "startDate" ? "task-start-date" : "task-due-date"}
        label={label}
        value={values[name]}
        editable={canEdit}
        disabled={disabled}
        error={Boolean(errors[name])}
        onChange={change(name)}
      />
      {errors[name] && (
        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
          {errors[name]}
        </Typography>
      )}
    </Box>
  );

  return (
    <Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
        {box("startDate", "Start date")}
        {box("dueDate", "Due date")}
      </Box>
      {(summary || waiting || (canEdit && (hasDates || draft))) && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.75, minHeight: 30 }}>
          <Typography variant="caption" color="text.secondary" sx={{ flexGrow: 1 }}>
            {waiting ? `Now pick the ${values.startDate ? "due" : "start"} date.` : summary}
          </Typography>
          {canEdit && (hasDates || draft) && (
            <Button size="small" color="inherit" disabled={disabled} onClick={clear} sx={{ color: "text.secondary" }}>
              Clear dates
            </Button>
          )}
        </Box>
      )}
      {readOnlyNote && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
          {readOnlyNote}
        </Typography>
      )}
    </Box>
  );
};

export default TaskDateFields;
