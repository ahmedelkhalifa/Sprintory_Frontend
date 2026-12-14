import { Link as RouterLink, Navigate } from "react-router-dom";
import { Box, Card, CardActionArea, CardContent, Stack, Typography } from "@mui/material";
import { PERMISSIONS } from "../../constants/projects";
import { pressableCard, reveal } from "../../theme/motion";
import { can, projectTabPath } from "../../utils/project";
import NoWorkAccess from "../tasks/NoWorkAccess";
import { reportsFor } from "./reportList";

// the grid follows its own width, so an open sidebar counts too: one, two, then three cards to a row
const TWO = "@container (min-width: 560px)";
const THREE = "@container (min-width: 960px)";

// six tracks, so every row is filled whatever the number of reports (a Viewer has five, Kanban three or two):
// a card takes two of them (three to a row), and the last ones share what would be a half-empty row
const cardSpan = (index, count) => {
    const last = index === count - 1;
    const over = count % 3;
    const shared = over > 0 && index >= count - over;
    return {
        gridColumn: "span 6",
        [TWO]: { gridColumn: last && count % 2 === 1 ? "span 6" : "span 3" },
        [THREE]: { gridColumn: shared ? `span ${6 / over}` : "span 2" },
    };
};

// one report: its schematic picture on top, then the name and what it's for; the whole card opens the report
const ReportCard = ({ report, to, sx }) => {
    const { title, description, Illustration } = report;
    return (
        <Card variant="outlined" sx={{ minWidth: 0, ...pressableCard(".MuiCardActionArea-root"), ...sx }}>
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
                    <Typography variant="body2" sx={{ mt: 0.75, color: "text.secondary" }}>
                        {description}
                    </Typography>
                </CardContent>
            </CardActionArea>
        </Card>
    );
};

// .../reports: a card per report, three to a row when there's room; .../reports/:view: that report in full. Scrum gets all six reports;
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
                <Typography variant="h5" component="h2">{title}</Typography>
                {view}
            </Stack>
        );
    }

    return (
        <Box sx={{ containerType: "inline-size", ...reveal() }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 3 }}>
                {reports.map((item, index) => (
                    <ReportCard
                        key={item.id}
                        report={item}
                        to={`${base}/${item.id}`}
                        sx={cardSpan(index, reports.length)}
                    />
                ))}
            </Box>
        </Box>
    );
};

export default ReportsTab;