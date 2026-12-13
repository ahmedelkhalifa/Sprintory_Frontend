import { ListItemButton, Typography } from "@mui/material";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ToolbarList from "../general/ToolbarList";
import { TOOLBAR_ROW_SX } from "./timelineLayout";

// The schedule's conflicts (PMP-48 AC 17, 20; backend schedule-docs §2-3) behind a "6 conflicts" button on the
// toolbar, each with the backend's sentence ("PMP-11 starts before PMP-10 ends", "PMP-6 ends after milestone Beta
// release"). Picking one closes the list and scrolls the chart to its row (`onSelect(conflict)`). No conflicts, no
// button. They are only shown: saving dates is never blocked.
const ConflictsList = ({ conflicts, onSelect }) => {
  if (conflicts.length === 0) return null;

  return (
    <ToolbarList
      icon={<WarningAmberRoundedIcon sx={{ color: "error.main" }} />}
      label={`${conflicts.length} ${conflicts.length === 1 ? "conflict" : "conflicts"}`}
      hint="Pick one to see it on the chart."
    >
      {(close) =>
        conflicts.map((conflict) => (
          <li key={`${conflict.type}-${conflict.dependencyId ?? conflict.milestoneId}-${conflict.taskIds.join("-")}`}>
            <ListItemButton
              onClick={() => {
                close();
                onSelect(conflict);
              }}
              sx={TOOLBAR_ROW_SX}
            >
              <Typography variant="body2">{conflict.message}</Typography>
            </ListItemButton>
          </li>
        ))
      }
    </ToolbarList>
  );
};

export default ConflictsList;
