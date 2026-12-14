import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Paper, Stack, Typography } from "@mui/material";
import MilestoneRow from "../milestones/MilestoneRow";
import { CARD_PX } from "../projects/overview/cardLayout";
import { projectMilestonesPath } from "../../utils/project";
import { urgentMilestones } from "../../utils/progressReport";

// The Progress report's milestones, kept short however many there are: the most urgent open ones as the Overview's own
// rows, then a link to the full list there. `filtered`: the report is narrowed to one milestone, so its list doesn't
// hold them all
const ProgressMilestones = ({ workspace, project, milestones, filtered, sx }) => {
  const shown = urgentMilestones(milestones);
  const more = milestones.length > 0 && (filtered || milestones.length > shown.length);
  const viewAll = filtered || milestones.length === 1 ? "View all milestones" : `View all ${milestones.length} milestones`;

  return (
    <Paper variant="outlined" sx={{ display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden", ...sx }}>
      <Typography variant="h6" component="h3" sx={{ px: CARD_PX, pt: 2.5, pb: 0.5 }}>
        Milestones
      </Typography>
      {shown.length === 0 ? (
        <Typography variant="body2" sx={{ px: CARD_PX, pt: 1, pb: 2.5, color: "text.secondary" }}>
          {milestones.length === 0 ? "No milestones in this project." : "Every milestone is reached."}
        </Typography>
      ) : (
        <Stack sx={{ "& > * + *": { borderTop: 1, borderColor: "divider" } }}>
          {shown.map((milestone) => (
            <MilestoneRow key={milestone.id} workspace={workspace} project={project} milestone={milestone} wideBar />
          ))}
        </Stack>
      )}
      {more && (
        <Box sx={{ mt: "auto", px: CARD_PX, py: 1.5, borderTop: 1, borderColor: "divider" }}>
          <Link component={RouterLink} to={projectMilestonesPath(workspace, project)} variant="body2" underline="hover">
            {viewAll}
          </Link>
        </Box>
      )}
    </Paper>
  );
};

export default ProgressMilestones;
