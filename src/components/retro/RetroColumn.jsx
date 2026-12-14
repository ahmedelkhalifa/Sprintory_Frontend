import { useState } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RetroCard from "./RetroCard";
import RetroCardForm from "./RetroCardForm";
import RetroHeading from "./RetroHeading";
import { hoverTransition, pressable } from "../../theme/motion";

// One of the three columns ("Went well", "To improve", "Ideas") with its cards, already in order, open on the page like
// a Board column. After the last card, where the next one lands, a field asks the column's `question`; a click turns it
// into the editor. `onAdd(body)` answers an error text or null; the other callbacks are the cards'.
const RetroColumn = ({ label, question, items, retro, workspace, project, onAdd, ...cardCallbacks }) => {
  const [adding, setAdding] = useState(false);

  return (
    <Box component="section" aria-label={label} sx={{ minWidth: 0 }}>
      <RetroHeading title={label} count={items.length} />
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {items.length > 0 && (
          <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1 }}>
            {items.map((item) => (
              <RetroCard key={item.id} item={item} retro={retro} workspace={workspace} project={project} {...cardCallbacks} />
            ))}
          </Box>
        )}

        {adding && (
          <RetroCardForm
            projectId={retro.projectId}
            saveLabel="Add"
            placeholder={question}
            ariaLabel={`New card: ${label}`}
            locked={!retro.canContribute}
            onSave={onAdd}
            onCancel={() => setAdding(false)}
          />
        )}
        {!adding && retro.canContribute && (
          <ButtonBase
            onClick={() => setAdding(true)}
            aria-label={`${question} Add a card`}
            sx={{
              justifyContent: "flex-start",
              textAlign: "left",
              gap: 1,
              minHeight: 42,
              px: 1.5,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              color: "text.secondary",
              cursor: "text",
              ...pressable(0.98, hoverTransition("border-color")),
              "&:hover": { borderColor: "text.disabled" },
              "&.Mui-focusVisible": {
                borderColor: "primary.main",
                boxShadow: (theme) => `0 0 0 1px ${theme.palette.primary.main}`,
              },
            }}
          >
            <AddIcon sx={{ fontSize: 18 }} />
            <Typography variant="body2" component="span">
              {question}
            </Typography>
          </ButtonBase>
        )}
        {!adding && !retro.canContribute && items.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No cards
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default RetroColumn;
