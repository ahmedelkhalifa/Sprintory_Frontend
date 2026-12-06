import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import OverviewCard from "../projects/overview/OverviewCard";
import LoadState from "../general/LoadState";
import UserAvatar from "../general/UserAvatar";
import WorkloadLevelIcon from "../workload/WorkloadLevelIcon";
import WorkloadValue from "../workload/WorkloadValue";
import { getTeamCapacitySummary } from "../../api/allocationsApi";
import { useAsync } from "../../hooks/useAsync";
import { reveal } from "../../theme/motion";
import { ALLOCATION_ERROR_MESSAGES, allocationsPath, teamCapacityText } from "../../utils/allocation";
import { workloadCardText, workloadPath } from "../../utils/workload";

const avatarUser = (person) => ({ userId: person.userId, firstName: person.name, lastName: "" });

// PMP-53's part of the card, from the same summary (no request of its own): managers (`workloadScope: "ALL"`) see
// how many people are over 100% in the next 8 weeks (only when there are any) and the three most loaded this week;
// everyone else their own highest day in the next 8 weeks. Then the link to the Workload page.
const WorkloadPart = ({ workspace, project, workload }) => (
  <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: 1.5, pb: 1, borderTop: 1, borderColor: "divider" }}>
    {workload.scope === "ALL" ? (
      <>
        {workload.warning && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 1.25, color: "error.main" }}>
            <WorkloadLevelIcon level="OVERALLOCATED" size={18} />
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {workload.warning}
            </Typography>
          </Box>
        )}
        {workload.top.length > 0 && (
          <>
            <Typography variant="caption" color="text.secondary" component="h3" sx={{ fontWeight: 600 }}>
              Most loaded this week
            </Typography>
            <Box component="ul" sx={{ m: 0, p: 0 }}>
              {workload.top.map((person) => (
                <Box component="li" key={person.userId} sx={{ listStyle: "none", display: "flex", alignItems: "center", gap: 1.25, py: 0.75 }}>
                  <UserAvatar user={avatarUser(person)} size={26} />
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                    {person.name}
                  </Typography>
                  <WorkloadValue total={person.total} level={person.level} />
                </Box>
              ))}
            </Box>
          </>
        )}
      </>
    ) : (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          My highest day in the next 8 weeks
        </Typography>
        <WorkloadValue total={workload.peak.total} level={workload.peak.level} />
      </Box>
    )}
    <Button
      size="small"
      startIcon={<InsightsOutlinedIcon />}
      component={RouterLink}
      to={workloadPath(workspace, project)}
      sx={{ mt: 0.5, ml: -0.75 }}
    >
      {workload.link}
    </Button>
  </Box>
);

// The Overview's "Team capacity" card (R20, PMP-52, §7.1; PMP-53 adds its workload part).
// Managers (`scope: "ALL"`) see how many people are allocated this week and "Allocations"; everyone else their own
// highest share this week and "My allocations". Both open the Allocations page. The Overview renders it only for
// people who can see allocations (never a Viewer), so a Viewer makes no request. The workload part follows the
// summary's own `workloadScope`, which is null for a workspace admin outside the project (and an older backend).
const TeamCapacityCard = ({ workspace, project }) => {
  const state = useAsync((signal) => getTeamCapacitySummary(project.id, signal), [project.id], {
    fallback: "Couldn't load the team capacity.",
    messages: ALLOCATION_ERROR_MESSAGES,
  });
  const text = teamCapacityText(state.data);
  const workload = workloadCardText(state.data);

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
        <Box sx={reveal(0)}>
          <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2, display: "flex", alignItems: "baseline", gap: 1 }}>
            <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>
              {text.value}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {text.label}
            </Typography>
          </Box>
          {workload && <WorkloadPart workspace={workspace} project={project} workload={workload} />}
        </Box>
      )}
    </OverviewCard>
  );
};

export default TeamCapacityCard;
