// A field in a task's Details that reads like plain text until it's hovered (a hairline) or focused (the blue
// outline), like Jira's. The hover and focus borders come from the theme; only the resting look changes here.
// Read-only fields (a viewer, an archived project) drop the arrow too.
export const quietFieldSx = {
  "& .MuiOutlinedInput-root": { bgcolor: "transparent" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "transparent" },
  "& .MuiOutlinedInput-root.Mui-disabled": {
    "& .MuiSelect-icon, & .MuiAutocomplete-endAdornment": { display: "none" },
  },
};
