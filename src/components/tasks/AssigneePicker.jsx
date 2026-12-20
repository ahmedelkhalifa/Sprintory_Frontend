import { Autocomplete, Box, FormLabel, TextField } from "@mui/material";
import UserAvatar from "../general/UserAvatar";
import { listProjectMembers } from "../../api/projectsApi";
import { usePagedList } from "../../hooks/usePagedList";
import { memberLabel } from "../../utils/people";

// "Assignee" field: the project's members, searched on the server as the user types. `value` is a member
// ({ userId, firstName, ... }) or null for unassigned; a member with only a userId still shows.
// `label={null}` leaves out the label above it (the task page puts its labels on the left); `error` is a text under it
const AssigneePicker = ({
  id,
  projectId,
  value,
  onChange,
  disabled = false,
  multiple = false,
  label = multiple ? "Assignees" : "Assignee",
  placeholder = multiple ? "Select people" : "Unassigned",
  error = "",
}) => {
  const people = usePagedList(
    (params, signal) => listProjectMembers(projectId, params, signal),
    [projectId],
    { enabled: !disabled, size: 20 },
  );
  // the current assignee stays a valid option even when the search doesn't return them
  // a member given by id only (the assistant's prefill) takes the name of the loaded one, when the list has it
  const known = (member) => people.items.find((p) => p.userId === member.userId) ?? member;
  const selected = (multiple ? value ?? [] : value ? [value] : []).map(known);
  const options = [...selected.filter((member) => !people.items.some((p) => p.userId === member.userId)), ...people.items];

  return (
    <Box>
      {label && (
        <FormLabel htmlFor={id} sx={{ display: "block", mb: 0.5, fontSize: 14, fontWeight: 500, color: "text.primary" }}>
          {label}
        </FormLabel>
      )}
      <Autocomplete
        id={id}
        multiple={multiple}
        disableCloseOnSelect={multiple}
        limitTags={3}
        value={multiple ? selected : (selected[0] ?? null)}
        onChange={(_, member) => onChange(member)}
        onInputChange={(_, text, reason) => reason === "input" && people.setSearch(text)}
        options={options}
        filterOptions={(list) => list} // the server already searched
        getOptionLabel={memberLabel}
        isOptionEqualToValue={(option, selected) => option.userId === selected.userId}
        loading={people.loading}
        disabled={disabled}
        noOptionsText={people.search ? "No members match" : "No members"}
        renderOption={({ key, ...props }, member) => (
          <Box component="li" key={key} {...props} sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
            <UserAvatar user={member} size={26} />
            {memberLabel(member)}
          </Box>
        )}
        renderInput={(params) => (
          <TextField {...params} size="small" placeholder={placeholder} error={Boolean(error)} helperText={error} />
        )}
      />
    </Box>
  );
};

export default AssigneePicker;
