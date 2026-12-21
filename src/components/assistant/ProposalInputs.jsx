import { Box, MenuItem, TextField } from "@mui/material";
import { proposalInputs } from "../../utils/proposal";

// what an action still needs from the person (PMP-201, ai-docs.md §16.2): a choice (the goal's outcome, where unfinished
// work goes, a column for the tasks) or a text (why a sprint is cancelled). All are required and only the offered choices
// can be picked. A refused Apply keeps what was entered
const ProposalInputs = ({ card }) => {
  const fields = proposalInputs(card.proposal);
  if (fields.length === 0) return null;
  return (
    <Box sx={{ mt: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
      {fields.map((field) => {
        const value = card.inputs[field.name] ?? "";
        const select = field.kind === "SELECT";
        return (
          <TextField
            key={field.name}
            select={select}
            multiline={!select}
            minRows={select ? undefined : 2}
            maxRows={select ? undefined : 8}
            required
            fullWidth
            size="small"
            label={field.label}
            value={value}
            disabled={Boolean(card.busy)}
            onChange={(event) => card.setInput(field.name, event.target.value)}
            helperText={!select && field.maxLength ? `${value.length} / ${field.maxLength}` : undefined}
            slotProps={select ? undefined : { htmlInput: { maxLength: field.maxLength ?? undefined } }}
          >
            {select
              ? (field.choices ?? []).map((choice) => (
                  <MenuItem key={choice.value} value={choice.value}>
                    {choice.label}
                  </MenuItem>
                ))
              : undefined}
          </TextField>
        );
      })}
    </Box>
  );
};

export default ProposalInputs;
