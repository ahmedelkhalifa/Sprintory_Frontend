import { useState } from "react";
import { Box, Button, ListItemIcon, Menu, MenuItem, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { filterButtonSx } from "../tasks/filters/filterStyles";

// the report toolbars' height: they share the line with the title
export const FILTER_HEIGHT = 32;

// the box of a report filter: neutral while it narrows nothing, blue once it does, like every filter in the app
export const FilterButton = ({ on, sx, children, ...props }) => (
  <Button
    variant="outlined"
    color={on ? "primary" : "inherit"}
    endIcon={<KeyboardArrowDownIcon />}
    sx={{ ...filterButtonSx(on), height: FILTER_HEIGHT, justifyContent: "space-between", minWidth: 0, ...sx }}
    {...props}
  >
    <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
      {children}
    </Box>
  </Button>
);

// one line of the menu: a check when it's picked, the name, an optional quiet `note` on the right
const Option = ({ selected, label, note, onClick }) => (
  <MenuItem selected={selected} onClick={onClick}>
    <ListItemIcon>{selected && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
    <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
      {label}
    </Box>
    {note && (
      <Typography variant="caption" component="span" sx={{ ml: 2, color: "text.secondary" }}>
        {note}
      </Typography>
    )}
  </MenuItem>
);

// A report filter with one value ("All sprints ▾"): `options` are { value, label, note }, `allLabel` is the choice
// that filters nothing (value ""), `name` says what it picks for screen readers. Without `allLabel` it's a setting
// that always has a value and narrows nothing, so it stays neutral
const FilterSelect = ({ name, value, options, allLabel, onChange, sx }) => {
  const [anchor, setAnchor] = useState(null);
  const label = value ? (options.find((option) => option.value === value)?.label ?? name) : allLabel;

  const pick = (next) => {
    setAnchor(null);
    if (next !== value) onChange(next);
  };

  return (
    <>
      <FilterButton
        on={Boolean(allLabel && value)}
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-label={`${name}: ${label}`}
        sx={{ maxWidth: { sm: 220 }, ...sx }}
      >
        {label}
      </FilterButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { mt: 0.75, minWidth: 220, maxWidth: 360, maxHeight: 420 } } }}
      >
        {allLabel && <Option selected={!value} label={allLabel} onClick={() => pick("")} />}
        {options.map((option) => (
          <Option key={option.value} selected={option.value === value} {...option} onClick={() => pick(option.value)} />
        ))}
      </Menu>
    </>
  );
};

export default FilterSelect;
