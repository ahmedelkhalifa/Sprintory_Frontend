import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import SectionCard from "../general/SectionCard";
import ProjectAvatar from "../projects/ProjectAvatar";
import { projectTabPath } from "../../utils/project";
import { sprintDays, sprintDaysText, sprintPoints } from "../../utils/myWork";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import DayStrip from "../sprints/DayStrip";

// the sprint's done points against its commitment; past 100% (work added after the start) the bar just stays full
const PointsBar = ({ points }) => (
  <Box sx={{ mt: 1.25 }}>
    <Box aria-hidden="true" sx={{ height: 6, borderRadius: "1px", bgcolor: "action.selected", overflow: "hidden" }}>
      <Box sx={{ height: "100%", width: `${Math.min(points.done / points.total, 1) * 100}%`, bgcolor: "success.main" }} />
    </Box>
    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
      {points.done} of {points.total} points done
    </Typography>
  </Box>
);

// each Scrum project's running sprint: how far it is, against its dates and its points.
// sprints: [{ project, sprint, overdue }]
const ActiveSprints = ({ sprints }) => {
  const { workspace } = useWorkspaceAccess();

  return (
    <SectionCard title="Active sprints" count={sprints.length}>
      {sprints.map(({ project, sprint, overdue }) => {
        const days = sprintDays(sprint);
        const late = overdue || days?.overdue > 0;
        const text = late && days?.overdue === 0 ? "Past end date" : sprintDaysText(days);
        const points = sprintPoints(sprint);
        return (
          <Box key={sprint.id} sx={{ px: { xs: 2, sm: 2.5 }, py: 1.75, "& + &": { borderTop: 1, borderColor: "divider" } }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
              <ProjectAvatar project={project} size={24} />
              <Link
                component={RouterLink}
                to={projectTabPath(workspace, project, "board")}
                color="text.primary"
                noWrap
                sx={{ fontWeight: 600, minWidth: 0 }}
              >
                {sprint.name}
              </Link>
              <Typography variant="body2" color="text.secondary" noWrap sx={{ flexShrink: 0 }}>
                {project.name}
              </Typography>
            </Box>
            {sprint.goal && (
              <Typography variant="body2" color="text.secondary" noWrap sx={{ mt: 0.5 }} title={sprint.goal}>
                {sprint.goal}
              </Typography>
            )}
            {days && <DayStrip days={days} label={text} sx={{ mt: 1.25 }} />}
            <Typography
              variant="caption"
              sx={{ display: "block", mt: 0.75, color: late ? "error.main" : "text.secondary", fontWeight: late ? 600 : 400 }}
            >
              {text}
            </Typography>
            {points && <PointsBar points={points} />}
          </Box>
        );
      })}
    </SectionCard>
  );
};

export default ActiveSprints;
