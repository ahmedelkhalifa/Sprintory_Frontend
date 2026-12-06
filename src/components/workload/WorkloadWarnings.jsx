import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Paper, Typography } from "@mui/material";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import { WORKLOAD_WARNINGS_SHOWN, namedWarnings } from "../../utils/workload";

// The overallocation warnings of the period shown (PMP-53 §2): the backend merges a person's days over 100% into one
// warning with its highest total, so nothing is worked out here. With `rebalancePath(userId)` (only for `canManage`)
// each one links to that person's allocations; `linkState` lets that page lead back here. Nothing when there are none.
const WorkloadWarnings = ({ data, rebalancePath, linkState }) => {
  const [showAll, setShowAll] = useState(false);
  const warnings = namedWarnings(data);
  if (warnings.length === 0) return null;
  const shown = showAll ? warnings : warnings.slice(0, WORKLOAD_WARNINGS_SHOWN);
  const count = warnings.length;

  return (
    <Paper elevation={0} component="section" aria-labelledby="workload-warnings" sx={{ border: 1, borderColor: "divider", borderRadius: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: { xs: 1.5, sm: 2.5 }, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ display: "flex", color: "error.main" }}>
          <WorkloadLevelIcon level="OVERALLOCATED" size={18} />
        </Box>
        <Typography id="workload-warnings" variant="subtitle2" component="h2">
          {count === 1 ? "1 overallocation" : `${count} overallocations`} in this period
        </Typography>
      </Box>
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {shown.map((warning) => (
          <Box
            component="li"
            key={`${warning.userId}-${warning.from}`}
            sx={{
              listStyle: "none",
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              px: { xs: 1.5, sm: 2.5 },
              py: 1,
              borderTop: 1,
              borderColor: "divider",
              "&:first-of-type": { borderTop: 0 },
            }}
          >
            <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>
              <Box component="span" sx={{ fontWeight: 600 }}>
                {warning.name}
              </Box>
              <Box component="span" sx={{ color: "text.secondary" }}>
                {" · "}
                {warning.text}
              </Box>
            </Typography>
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
        ))}
      </Box>
      {count > WORKLOAD_WARNINGS_SHOWN && (
        <Box sx={{ px: { xs: 1, sm: 2 }, py: 1, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" color="inherit" onClick={() => setShowAll((all) => !all)}>
            {showAll ? "Show fewer" : `Show all ${count}`}
          </Button>
        </Box>
      )}
    </Paper>
  );
};

export default WorkloadWarnings;
