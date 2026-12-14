import { Link as RouterLink, Navigate } from "react-router-dom";
import { Box, Card, CardActionArea, CardContent, Stack, Typography } from "@mui/material";
import { PERMISSIONS } from "../../constants/projects";
import { pressableCard, reveal } from "../../theme/motion";
import { can, projectTabPath } from "../../utils/project";
import NoWorkAccess from "../tasks/NoWorkAccess";
import { reportsFor } from "./reportList";

// one report: its schematic picture on top, then the name and what it's for; the whole card opens the report
const ReportCard = ({ report, to }) => {
    const { title, description, Illustration } = report;
    return (
        <Card variant="outlined" sx={{ minWidth: 0, ...pressableCard(".MuiCardActionArea-root") }}>
            <CardActionArea
                component={RouterLink}
                to={to}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${title} report (opens in a new tab)`}
                sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}
            >
                <Box sx={{ px: { xs: 2.5, sm: 3 }, pt: { xs: 2.5, sm: 3 }, pb: 1 }}>
                    <Illustration />
                </Box>
                <CardContent sx={{ px: { xs: 2.5, sm: 3 }, pb: { xs: 2.5, sm: 3 } }}>
                    <Typography variant="h6" component="h2">
                        {title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                        {description}
                    </Typography>
                </CardContent>
            </CardActionArea>
        </Card>
    );
};

// .../reports: a card per report, two to a row; .../reports/:view: that report in full. Scrum gets all six reports;
// Kanban hides Sprint, Burndown and Velocity (`scrumOnly`), and Viewers don't see Workload history (`canView`).
const ReportsTab = ({ workspace, project, view }) => {
    const base = projectTabPath(workspace, project, "reports");
    const reports = reportsFor(project.template, project);
    const report = reports.find((item) => item.id === view);

    if (view && !report) return <Navigate to={base} replace />;
    if (!can(project, PERMISSIONS.VIEW_WORK)) return <NoWorkAccess />;

    if (report) {
        const { title, View, ownTitle } = report;
        const view = <View key={project.id} projectId={project.id} workspace={workspace} project={project} title={title} />;
        // a report with `ownTitle` puts the title in its own header (Progress: on one line with its filters)
        if (ownTitle) return view;
        return (
            <Stack spacing={2}>
                <Typography variant="h6" component="h2">{title}</Typography>
                {view}
            </Stack>
        );
    }

    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
                gap: 3,
                maxWidth: 1100,
                ...reveal(),
            }}
        >
            {reports.map((item) => (
                <ReportCard key={item.id} report={item} to={`${base}/${item.id}`} />
            ))}
        </Box>
    );
};

export default ReportsTab;