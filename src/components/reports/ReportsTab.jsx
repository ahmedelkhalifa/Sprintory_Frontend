import { Link as RouterLink, Navigate } from "react-router-dom";
import { Box, Card, CardActionArea, CardContent, Stack, Typography } from "@mui/material";
import { PERMISSIONS } from "../../constants/projects";
import { pressableCard, reveal } from "../../theme/motion";
import { can, projectTabPath } from "../../utils/project";
import NoWorkAccess from "../tasks/NoWorkAccess";
import { reportsFor } from "./reportList";

const ReportCard = ({ report, to, projectId }) => {
  const { title, Preview } = report;
  return (
    <Card variant="outlined" sx={{ minWidth: 0, ...pressableCard(".MuiCardActionArea-root") }}>
      <CardActionArea
        component={RouterLink}
        to={to}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title} report (opens in a new tab)`}
      >
        <CardContent>
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>{title}</Typography>
          <Preview projectId={projectId} />
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

// .../reports: a card per report; .../reports/:view: that report in full. A Kanban project has the Time report only
// (burndown and velocity are about sprints), so a sprint report's url there goes back to the cards
const ReportsTab = ({ workspace, project, view }) => {
  const base = projectTabPath(workspace, project, "reports");
  const reports = reportsFor(project.template);
  const report = reports.find((item) => item.id === view);

  if (view && !report) return <Navigate to={base} replace />;
  if (!can(project, PERMISSIONS.VIEW_WORK)) return <NoWorkAccess />;

  if (report) {
    const { title, View } = report;
    return (
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">{title}</Typography>
        <View key={project.id} projectId={project.id} workspace={workspace} project={project} />
      </Stack>
    );
  }

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: 2, ...reveal() }}>
      {reports.map((item) => (
        <ReportCard key={item.id} report={item} to={`${base}/${item.id}`} projectId={project.id} />
      ))}
    </Box>
  );
};

export default ReportsTab;
