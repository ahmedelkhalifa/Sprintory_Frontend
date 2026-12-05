import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import OverviewCard from "../projects/overview/OverviewCard";
import LoadState from "../general/LoadState";
import { getTeamCapacitySummary } from "../../api/allocationsApi";
import { useAsync } from "../../hooks/useAsync";
import { reveal } from "../../theme/motion";
import { ALLOCATION_ERROR_MESSAGES, allocationsPath, teamCapacityText } from "../../utils/allocation";

// The Overview's "Team capacity" card (R20, PMP-52, §7.1; PMP-53 adds its workload parts to the same card).
// Managers (`scope: "ALL"`) see how many people are allocated this week and "Allocations"; everyone else their own
// highest share this week and "My allocations". Both open the Allocations page. The Overview renders it only for
// people who can see allocations (never a Viewer), so a Viewer makes no request.
const TeamCapacityCard = ({ workspace, project }) => {
  const state = useAsync((signal) => getTeamCapacitySummary(project.id, signal), [project.id], {
    fallback: "Couldn't load the team capacity.",
    messages: ALLOCATION_ERROR_MESSAGES,
  });
  const text = teamCapacityText(state.data);

  return (
    <OverviewCard
      Icon={GroupsOutlinedIcon}
      title="Team capacity"
      action={
        text && (
          <Button size="small" component={RouterLink} to={allocationsPath(workspace, project)}>
            {text.button}
          </Button>
        )
      }
    >
      {!text ? (
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={1} />
      ) : (
        <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2, display: "flex", alignItems: "baseline", gap: 1, ...reveal(0) }}>
          <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>
            {text.value}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {text.label}
          </Typography>
        </Box>
      )}
    </OverviewCard>
  );
};

export default TeamCapacityCard;
