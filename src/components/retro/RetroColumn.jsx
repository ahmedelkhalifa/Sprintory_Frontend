import { useState } from "react";
import { Box, Button, Chip, Paper, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import RetroCard from "./RetroCard";
import RetroCardForm from "./RetroCardForm";

// each column's mark: an icon in its tone, so the three read apart at a glance (no tinted panels)
const COLUMN_LOOK = {
  WENT_WELL: { Icon: CheckCircleOutlineRoundedIcon, tone: "success.main" },
  TO_IMPROVE: { Icon: BuildOutlinedIcon, tone: "warning.main" },
  IDEAS: { Icon: LightbulbOutlinedIcon, tone: "info.main" },
};

// One of the three columns ("Went well", "To improve", "Ideas") with its cards, already in order, and "Add a card" at
// the bottom, where a new card lands. `onAdd(body)` answers an error text or null; the other callbacks are the cards'.
const RetroColumn = ({ value, label, items, retro, onAdd, ...cardCallbacks }) => {
  const [adding, setAdding] = useState(false);
  const { canContribute } = retro;
  const look = COLUMN_LOOK[value] ?? COLUMN_LOOK.IDEAS;

  return (
    <Paper
      component="section"
      aria-label={label}
      elevation={0}
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        overflow: "hidden",
        // the same faint slate as the board's columns, so the cards stand out
        bgcolor: alpha(theme.palette.text.primary, 0.03),
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.75, py: 1.25 }}>
        <look.Icon fontSize="small" sx={{ color: look.tone }} aria-hidden="true" />
        <Typography variant="subtitle1" component="h3" sx={{ flexGrow: 1 }}>
          {label}
        </Typography>
        {/* a neutral count, like the section cards': colour stays for state */}
        <Chip
          label={items.length}
          size="small"
          aria-label={`${items.length} ${items.length === 1 ? "card" : "cards"}`}
          sx={{ height: 20, bgcolor: "action.selected", color: "text.secondary", fontWeight: 600 }}
        />
      </Box>

      <Box sx={{ px: 1, pb: 1, display: "flex", flexDirection: "column", gap: 1 }}>
        {items.length > 0 ? (
          <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1 }}>
            {items.map((item) => (
              <RetroCard key={item.id} item={item} retro={retro} {...cardCallbacks} />
            ))}
          </Box>
        ) : (
          !adding && (
            // the empty column keeps its place: a dashed outline where the first card will go
            <Box
              sx={{
                border: 1,
                borderStyle: "dashed",
                borderColor: "divider",
                borderRadius: 2,
                px: 2,
                py: 3.5,
                textAlign: "center",
              }}
            >
              <Typography variant="body2" color="text.secondary">
                No cards yet
              </Typography>
            </Box>
          )
        )}

        {adding && (
          <RetroCardForm
            projectId={retro.projectId}
            saveLabel="Add"
            ariaLabel={`New card: ${label}`}
            locked={!canContribute}
            onSave={onAdd}
            onCancel={() => setAdding(false)}
          />
        )}
        {canContribute && !adding && (
          <Button
            fullWidth
            size="small"
            color="inherit"
            startIcon={<AddIcon />}
            onClick={() => setAdding(true)}
            aria-label={`Add a card: ${label}`}
            sx={{ justifyContent: "flex-start", color: "text.secondary", px: 1.25 }}
          >
            Add a card
          </Button>
        )}
      </Box>
    </Paper>
  );
};

export default RetroColumn;
