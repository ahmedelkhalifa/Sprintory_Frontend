import { useState } from "react";
import { Autocomplete, Box, Button, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LabelChip from "./LabelChip";
import { labelTone } from "../../../utils/task";

// A task's label in its Details: one label per task. Set, it's a chip with × to remove it; empty, "Add label" opens a
// field with the project's labels (`options`), where a pick or Enter saves and Escape or leaving it closes.
// `value` is the task's `labels` list; `onChange(labels)`. Read-only when `disabled`.
const LabelField = ({ id, value, options, disabled, error, onChange }) => {
  const [adding, setAdding] = useState(false);

  const add = (label) => {
    setAdding(false);
    const clean = (label ?? "").trim();
    if (clean) onChange([clean]);
  };

  let content;
  if (adding) {
    content = (
      <Autocomplete
        id={id}
        freeSolo
        openOnFocus
        options={options}
        onChange={(_, next) => add(next)}
        renderInput={(params) => (
          <TextField
            {...params}
            autoFocus
            size="small"
            placeholder="Type a label and press Enter"
            onBlur={() => setAdding(false)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
          />
        )}
      />
    );
  } else if (value.length > 0) {
    content = (
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, py: 1 }}>
        {value.map((label) => (
          <LabelChip
            key={label}
            label={label}
            tone={labelTone(label)}
            onDelete={disabled ? undefined : () => onChange(value.filter((other) => other !== label))}
          />
        ))}
      </Box>
    );
  } else if (disabled) {
    content = (
      <Typography color="text.secondary" sx={{ py: 0.875 }}>
        None
      </Typography>
    );
  } else {
    content = (
      <Button
        id={id}
        size="small"
        startIcon={<AddIcon />}
        onClick={() => setAdding(true)}
        sx={{ border: 1, borderStyle: "dashed", borderColor: "divider", color: "text.secondary", px: 1.25, my: 0.5 }}
      >
        Add label
      </Button>
    );
  }

  return (
    <Box>
      {content}
      {error && (
        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
          {error}
        </Typography>
      )}
    </Box>
  );
};

export default LabelField;
