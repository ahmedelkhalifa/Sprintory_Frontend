import { Box, Tooltip } from "@mui/material";
import ToneChip from "../general/ToneChip";

export const ENDED_SPRINT_HINT = "This sprint has ended; its tasks are read-only.";

// A task kept by an ended sprint, or a subtask of one (`inEndedSprint`): the backend refuses edits, moves, deletes and
// new subtasks (409), so the fields are locked and this says why. Comments, files and time stay open.
const EndedSprintMark = ({ ended }) =>
  ended ? (
    <Tooltip title={ENDED_SPRINT_HINT}>
      <Box component="span" tabIndex={0} sx={{ display: "inline-flex", flexShrink: 0, borderRadius: 1 }}>
        <ToneChip tag label="Sprint ended" tone="text.secondary" />
      </Box>
    </Tooltip>
  ) : null;

export default EndedSprintMark;
