import { Box, Tooltip } from "@mui/material";
import ToneChip from "../general/ToneChip";

export const WONT_DO_HINT =
  "Closed as Won't do when the project was completed. The work was not delivered: it stays in its column and is not counted as done.";

// A task closed as Won't do (PMP-63, the response's `closedAsWontDo`): shown as its own resolution next to the status, never
// as done work. Nothing for any other task.
const WontDoMark = ({ task }) =>
  task?.closedAsWontDo ? (
    <Tooltip title={WONT_DO_HINT}>
      <Box component="span" sx={{ display: "inline-flex", flexShrink: 0 }}>
        <ToneChip tag label="Won't do" tone="text.secondary" />
      </Box>
    </Tooltip>
  ) : null;

export default WontDoMark;
