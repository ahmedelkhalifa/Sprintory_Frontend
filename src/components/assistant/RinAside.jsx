import { Box, IconButton, ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { segmentedSx } from "../general/segmentedSx";

export const RIN_ASIDE_LABEL = "Needs attention and summaries";

// Rin's side panel, beside the chat on a wide screen and in a drawer on a narrow one: Needs attention and Summaries
// behind a small switch, scrolling on their own so the page never does. Both stay mounted, so switching back doesn't
// load again. `onClose` hides the panel.
const RinAside = ({ view, onViewChange, needsAttention, summaries, onClose }) => (
  <Box
    component="aside"
    aria-label={RIN_ASIDE_LABEL}
    sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, height: "100%" }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, pt: 1.5, pb: 1 }}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={view}
        onChange={(_, next) => next && onViewChange(next)}
        aria-label="Show"
        sx={segmentedSx(32)}
      >
        <ToggleButton value="attention">Needs attention</ToggleButton>
        <ToggleButton value="summaries">Summaries</ToggleButton>
      </ToggleButtonGroup>
      <Tooltip title="Hide panel">
        <IconButton size="small" aria-label={`Hide ${RIN_ASIDE_LABEL.toLowerCase()}`} onClick={onClose} sx={{ ml: "auto" }}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Box>
    <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, pb: 2 }}>
      <Box hidden={view !== "attention"}>{needsAttention}</Box>
      <Box hidden={view !== "summaries"}>{summaries}</Box>
    </Box>
  </Box>
);

export default RinAside;
