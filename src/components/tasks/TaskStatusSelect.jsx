import { TextField } from "@mui/material";
import { columnOptions } from "./columnOptions";

// filled with the primary color when it can be changed, like Jira's status button. The fill goes on the input
// itself: the theme paints the outlined input's background, which would cover a fill on the TextField around it
const filledSx = {
  "& .MuiOutlinedInput-root": {
    bgcolor: "primary.main",
    borderRadius: 1,
    "&:hover": { bgcolor: "primary.dark" },
  },
  "& .MuiSelect-select, & .MuiSelect-select.Mui-disabled": {
    color: "primary.contrastText",
    WebkitTextFillColor: "currentColor",
    fontWeight: 600,
  },
  "& .MuiSvgIcon-root": { color: "primary.contrastText" },
  "& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline": { border: "none" },
  // the status circle sits on a paper-colored disc, so its color shows on the blue
  "& .MuiSelect-select .status-disc": { fill: (theme) => theme.palette.background.paper },
};

// The status at the top of a task page: the board's columns. `onChange(statusId)`.
const TaskStatusSelect = ({ value, columns, canEdit, disabled, onChange }) => (
  <TextField
    select
    size="small"
    value={value}
    disabled={disabled}
    onChange={(e) => onChange(e.target.value)}
    sx={{ minWidth: 160, ...(canEdit ? filledSx : {}) }}
    slotProps={{ htmlInput: { "aria-label": "Status" } }}
  >
    {columnOptions(columns)}
  </TextField>
);

export default TaskStatusSelect;
