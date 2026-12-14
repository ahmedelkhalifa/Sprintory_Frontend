import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import ToolbarList from "../general/ToolbarList";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import { namedWarnings } from "../../utils/workload";

// The overallocation warnings of the period shown (PMP-53 §2) behind a "2 over 100%" button on the toolbar, like the
// Timeline's conflicts: the backend merges a person's days over 100% into one warning with its highest total, so
// nothing is worked out here. With `rebalancePath(userId)` (only for `canManage`) each one links to that person's
// allocations; `linkState` lets that page lead back here. No warnings, no button.
const WorkloadWarnings = ({ data, rebalancePath, linkState, height }) => {
  const warnings = namedWarnings(data);
  if (warnings.length === 0) return null;

  return (
    <ToolbarList
      icon={
        <Box component="span" sx={{ display: "flex", color: "error.main" }}>
          <WorkloadLevelIcon level="OVERALLOCATED" size={18} />
        </Box>
      }
      label={`${warnings.length} over 100%`}
      hint="Planned for more than full time in the dates shown."
      height={height}
    >
      {() =>
        warnings.map((warning) => (
          <Box
            component="li"
            key={`${warning.userId}-${warning.from}`}
            sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1 }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                {warning.name}
              </Typography>
              <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                {warning.text}
              </Typography>
            </Box>
            {rebalancePath && (
              <Button
                size="small"
                component={RouterLink}
                to={rebalancePath(warning.userId)}
                state={linkState}
                aria-label={`Rebalance ${warning.name}'s allocations`}
              >
                Rebalance
              </Button>
            )}
          </Box>
        ))
      }
    </ToolbarList>
  );
};

export default WorkloadWarnings;
