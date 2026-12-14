import { Box, Skeleton, Tooltip, Typography } from "@mui/material";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import AddIcon from "@mui/icons-material/Add";
import OverviewSection, { CardAction } from "./OverviewSection";
import { CARD_PX } from "./cardLayout";
import UserAvatar from "../../general/UserAvatar";
import { memberLabel } from "../../../utils/people";
import { isProjectManager, projectRoleLabel } from "../../../utils/project";

const SHOWN = 5;

// "Project members" card: up to 5 members with their role, Project Managers first (with a neutral crown: a role, not
// a state, so no color). The header has "Add" (the Add people window, like every other section's Add) and "See all"
// (Settings → People and access). `preview` is a PageResponse.
const ProjectMembersCard = ({ project, preview, loading, canManage, onSeeAll, onAdd }) => {
  // sort is stable, so people keep the backend's alphabetical order within each group
  const shown = loading
    ? []
    : [...preview.content].sort((a, b) => isProjectManager(b) - isProjectManager(a)).slice(0, SHOWN);

  return (
    <OverviewSection
      title="Project members"
      count={preview ? preview.totalElements : undefined}
      action={
        <>
          {canManage && (
            <CardAction startIcon={<AddIcon />} onClick={onAdd} aria-label="Add member">
              Add
            </CardAction>
          )}
          <CardAction onClick={onSeeAll}>See all</CardAction>
        </>
      }
    >
      <Box sx={{ px: CARD_PX, pt: 0.5, pb: 2 }}>
        {loading
          ? [0, 1, 2].map((i) => <Skeleton key={i} height={44} />)
          : shown.map((member) => {
              return (
                <Box key={member.userId} sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 0.75 }}>
                  <UserAvatar user={member} size={32} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                      {memberLabel(member)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {member.roles.map((role) => projectRoleLabel(role, project.template)).join(", ")}
                    </Typography>
                  </Box>
                  {isProjectManager(member) && (
                    <Tooltip title="Project Manager">
                      <WorkspacePremiumOutlinedIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    </Tooltip>
                  )}
                </Box>
              );
            })}
      </Box>
    </OverviewSection>
  );
};

export default ProjectMembersCard;
