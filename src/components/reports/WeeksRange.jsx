import { useState } from "react";
import { Box, Button, Divider, ListItemIcon, MenuItem, MenuList, Popover, Stack, TextField, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import { FilterButton } from "./FilterSelect";
import {
  WORKLOAD_HISTORY_MAX_WEEKS,
  WORKLOAD_HISTORY_PRESETS,
  sundayOfWeek,
  validateWorkloadHistoryRange,
} from "../../utils/workloadHistory";

// The Workload history's weeks: one box like the other reports' filters ("Last 8 weeks"), which opens the usual
// lengths and, under them, two dates of one's own. Those are sent only on Apply, both or neither.
// `preset` is the length shown (null for own dates), `today` the server's (until it's known only the default works)
const WeeksRange = ({ label, preset, from, to, today, onPreset, onApply }) => {
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState({ from: "", to: "" });
  const complete = Boolean(draft.from && draft.to);
  const error = complete ? validateWorkloadHistoryRange(draft, today) : "";
  // no week after the current one
  const max = today ? sundayOfWeek(today) : undefined;

  const open = (event) => {
    setDraft({ from: from ?? "", to: to ?? "" });
    setAnchor(event.currentTarget);
  };
  const close = () => setAnchor(null);

  const pick = (weeks) => {
    close();
    if (weeks !== preset) onPreset(weeks);
  };
  const apply = (event) => {
    event.preventDefault();
    if (!complete || error) return;
    close();
    onApply(draft);
  };

  const field = (name, text) => (
    <TextField
      type="date"
      size="small"
      label={text}
      value={draft[name]}
      onChange={(event) => setDraft((prev) => ({ ...prev, [name]: event.target.value }))}
      error={Boolean(error)}
      helperText={name === "to" ? error : undefined}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { max } }}
      fullWidth
    />
  );

  return (
    <>
      <FilterButton
        on={preset !== WORKLOAD_HISTORY_PRESETS[0]}
        onClick={open}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-label={`Weeks: ${label}`}
      >
        {label}
      </FilterButton>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Weeks shown", sx: { mt: 0.75, width: 300, maxWidth: "calc(100vw - 32px)" } } }}
      >
        <MenuList aria-label="Weeks shown" autoFocusItem={Boolean(anchor)}>
          {WORKLOAD_HISTORY_PRESETS.map((weeks, index) => (
            <MenuItem key={weeks} selected={weeks === preset} disabled={index > 0 && !today} onClick={() => pick(weeks)}>
              <ListItemIcon>{weeks === preset && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
              Last {weeks} weeks
            </MenuItem>
          ))}
        </MenuList>
        <Divider />
        <Box component="form" onSubmit={apply} noValidate aria-label="Custom dates" sx={{ p: 2 }}>
          <Typography variant="subtitle1" component="h3">
            Custom dates
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.25, mb: 2, color: "text.secondary" }}>
            Whole weeks, Monday to Sunday, {WORKLOAD_HISTORY_MAX_WEEKS} at most.
          </Typography>
          <Stack spacing={2}>
            {field("from", "From")}
            {field("to", "To")}
          </Stack>
          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
            <Button type="submit" variant="contained" disabled={!complete || Boolean(error)}>
              Apply
            </Button>
          </Box>
        </Box>
      </Popover>
    </>
  );
};

export default WeeksRange;
