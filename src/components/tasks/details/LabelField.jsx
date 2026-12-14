import { useState } from "react";
import { Autocomplete, Box, Button, IconButton, TextField, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LabelChip from "./LabelChip";
import { labelTone } from "../../../utils/task";
import { TASK_LABEL_MAX, TASK_LABELS_MAX } from "../../../utils/validation";

// the dashed look of the add controls, so they read as "empty slot", not as an action button
const addSx = { border: 1, borderStyle: "dashed", borderColor: "divider", color: "text.secondary" };

// A task's labels in its Details (backend: up to TASK_LABELS_MAX, each up to TASK_LABEL_MAX characters). Each label
// is a chip with × to remove it; "Add label" opens a field with the project's labels (`options`, minus the task's).
// A pick or Enter adds one and the field stays open for the next; Escape or leaving it closes. A label that only
// differs in capitals from one the task has isn't added twice (the label filter ignores case too).
// `value` is the task's `labels`; `onChange(labels)` gets the whole new list. `disabled`: read-only. `busy`: a save
// is on its way, so nothing changes until the task comes back (the next change is built on the saved list).
const LabelField = ({ id, value, options, disabled = false, busy = false, error, onChange }) => {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [hint, setHint] = useState("");

  const taken = new Set(value.map((label) => label.toLowerCase()));
  const suggestions = options.filter((option) => !taken.has(option.toLowerCase()));
  const full = value.length >= TASK_LABELS_MAX;

  const close = () => {
    setAdding(false);
    setText("");
    setHint("");
  };

  const add = (raw) => {
    const clean = (raw ?? "").trim();
    if (!clean || busy) return;
    // too long: keep the text so it can be shortened, instead of failing on save
    if (clean.length > TASK_LABEL_MAX) {
      setHint(`At most ${TASK_LABEL_MAX} characters`);
      return;
    }
    setText("");
    setHint("");
    if (taken.has(clean.toLowerCase())) return;
    const next = [...value, clean];
    onChange(next);
    if (next.length >= TASK_LABELS_MAX) setAdding(false);
  };

  const remove = (label) => {
    if (!busy) onChange(value.filter((other) => other !== label));
  };

  if (disabled && value.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 0.875 }}>
        None
      </Typography>
    );
  }

  let control = null;
  if (adding) {
    control = (
      <Autocomplete
        id={id}
        freeSolo
        openOnFocus
        options={suggestions}
        value={null}
        inputValue={text}
        // "reset" is MUI putting the picked option into the box; the field empties itself after a pick instead
        onInputChange={(_, next, reason) => {
          if (reason === "reset") return;
          setText(next);
          setHint("");
        }}
        onChange={(_, next) => add(next)}
        sx={{ width: 240, maxWidth: "100%" }}
        renderInput={(params) => (
          <TextField
            {...params}
            autoFocus
            size="small"
            placeholder="Type a label, press Enter"
            error={Boolean(hint)}
            helperText={hint || undefined}
            onBlur={close}
            onKeyDown={(e) => e.key === "Escape" && close()}
          />
        )}
      />
    );
  } else if (!disabled && !full) {
    control =
      value.length === 0 ? (
        <Button id={id} size="small" startIcon={<AddIcon />} onClick={() => setAdding(true)} sx={{ ...addSx, px: 1.25 }}>
          Add label
        </Button>
      ) : (
        <Tooltip title="Add label">
          <IconButton id={id} size="small" aria-label="Add label" onClick={() => setAdding(true)} sx={{ ...addSx, borderRadius: 999, width: 28, height: 26 }}>
            <AddIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      );
  }

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, py: 0.75 }}>
        {value.map((label) => (
          <LabelChip key={label} label={label} tone={labelTone(label)} onDelete={disabled ? undefined : () => remove(label)} />
        ))}
        {control}
      </Box>
      {full && !disabled && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {TASK_LABELS_MAX} of {TASK_LABELS_MAX} labels, the most a task can have.
        </Typography>
      )}
      {error && (
        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
          {error}
        </Typography>
      )}
    </Box>
  );
};

export default LabelField;
