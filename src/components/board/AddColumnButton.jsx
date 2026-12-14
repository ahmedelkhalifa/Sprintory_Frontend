import { Box, Button, IconButton, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { MAX_COLUMNS } from "../../utils/board";
import { CARD_RADIUS } from "../../theme/layout";

// "Add column" after the board's last column, for people who configure the board: a dashed box in Settings, only a "+"
// on the Board itself (`compact`), level with the columns' names.
// Off (with the reason on hover) once the board has the most columns it can.
const fullReason = `A board can have at most ${MAX_COLUMNS} columns`;

const AddColumnButton = ({ full, onClick, compact = false }) => {
  if (compact) {
    return (
      <Tooltip title={full ? fullReason : "Add column"}>
        {/* a wrapper, so the tooltip still shows on a disabled button */}
        <Box sx={{ flexShrink: 0, alignSelf: "flex-start", mt: 0.75, mx: 1 }}>
          <IconButton aria-label="Add column" disabled={full} onClick={onClick} sx={{ width: 32, height: 32, p: 0 }}>
            <AddIcon fontSize="small" />
          </IconButton>
        </Box>
      </Tooltip>
    );
  }

  return (
    <Tooltip title={full ? fullReason : ""}>
      {/* a wrapper, so the tooltip still shows on a disabled button */}
      <Box sx={{ flexShrink: 0, alignSelf: "flex-start" }}>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<AddIcon />}
          disabled={full}
          onClick={onClick}
          sx={{
            width: 200,
            height: 50,
            justifyContent: "flex-start",
            px: 2,
            borderStyle: "dashed",
            borderColor: "divider",
            borderRadius: CARD_RADIUS,
            color: "text.secondary",
            "&:hover": { borderStyle: "dashed", borderColor: "primary.main", color: "primary.main" },
          }}
        >
          Add column
        </Button>
      </Box>
    </Tooltip>
  );
};

export default AddColumnButton;
