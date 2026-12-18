import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Paper, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import DonutLargeOutlinedIcon from "@mui/icons-material/DonutLargeOutlined";
import AlignHorizontalLeftOutlinedIcon from "@mui/icons-material/AlignHorizontalLeftOutlined";
import { segmentedSx } from "../general/segmentedSx";
import LoadState from "../general/LoadState";
import BreakdownCard from "./BreakdownCard";
import ExportButton from "./ExportButton";
import FilterSelect, { FILTER_HEIGHT } from "./FilterSelect";
import ProgressDateRange from "./ProgressDateRange";
import ProgressMilestones from "./ProgressMilestones";
import ProgressSummary from "./ProgressSummary";
import ProgressTrendChart from "./ProgressTrendChart";
import { getProgressReport } from "../../api/reportsApi";
import { exportProjectReport } from "../../api/exportsApi";
import { listMilestones } from "../../api/milestonesApi";
import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { SPRINT_STATUS, TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { sprintFilterSprints } from "../../utils/schedule";
import {
    PROGRESS_ERROR_MESSAGES,
    assigneeChartRows,
    assigneeSegments,
    loadProgressChart,
    priorityLabel,
    progressReportParams,
    progressRiskLinks,
    progressRiskRows,
    saveProgressChart,
    trendRangeLabel,
    typeLabel,
    validateProgressRange,
} from "../../utils/progressReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

// the chart switch: donuts (the default) or bars, each with its icon and what it says to screen readers
const CHART_OPTIONS = [
    { value: "donut", label: "Donut charts", Icon: DonutLargeOutlinedIcon },
    { value: "bars", label: "Bar charts", Icon: AlignHorizontalLeftOutlinedIcon },
];

const OPTIONS_ERROR = "Couldn't load the sprints and milestones, so those filters may be incomplete.";

const GAP = { xs: 2, sm: 2.5 };
// half the row each on phones (the chart switch and Export go under them), their own width from tablets up
const SELECT_SX = { flex: { xs: "1 1 calc(50% - 4px)", sm: "0 0 auto" } };

const loadFilterOptions = async (project, signal) => {
    const scrum = project.template === "SCRUM";
    const [current, ended, milestones] = await Promise.all([
        scrum ? listSprints(project.id, signal) : [],
        scrum ? listAllEndedSprints(project.id, signal) : [],
        listMilestones(project.id, signal),
    ]);
    return {
        sprints: sprintFilterSprints(current, ended),
        milestones: milestones?.milestones ?? [],
    };
};

// Reports → Progress (R22, PMP-55, backend reports-docs.md §4). Scrum and Kanban.
// Filters (from, to, sprintId, milestoneId) live in the URL query string so shared links reproduce the exact report.
// The completion and the risks in one panel, a ring per breakdown (type, priority, assignee), then the weekly chart beside
// the milestones. One column on phones. The rings can be bars instead: a switch at the end of the filters, each
// person's own choice kept in this browser (loadProgressChart), not in the url.
const ProgressView = ({ workspace, project, title }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const scrum = project.template === "SCRUM";
    const [chart, setChart] = useState(loadProgressChart);
    const changeChart = (value) => {
        if (!value) return; // the selected one was clicked again
        setChart(value);
        saveProgressChart(value);
    };

    const fromParam = searchParams.get("from") ?? "";
    const toParam = searchParams.get("to") ?? "";
    const sprintId = scrum ? (searchParams.get("sprintId") ?? "") : "";
    const milestoneId = searchParams.get("milestoneId") ?? "";
    // a hand-edited url can still hold a bad range; the date window itself never sends one
    const rangeError = validateProgressRange({ from: fromParam, to: toParam });

    const queryParams = progressReportParams({ from: fromParam, to: toParam, sprintId, milestoneId });
    const queryKey = JSON.stringify(queryParams);

    const options = useAsync((signal) => loadFilterOptions(project, signal), [project.id], {
        fallback: OPTIONS_ERROR,
    });

    const reportState = useAsync(
        (signal) => getProgressReport(project.id, queryParams, signal),
        [project.id, queryKey],
        {
            enabled: !rangeError,
            fallback: "Couldn't load the progress report. Please try again.",
            messages: PROGRESS_ERROR_MESSAGES,
        },
    );
    const report = useKeptData(reportState, queryKey);

    useReloadOnFocus(reportState.reload);

    const updateParams = (mutate) => {
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            mutate(next);
            return next;
        });
    };

    const applyDates = ({ from, to }) =>
        updateParams((params) => {
            params.set("from", from);
            params.set("to", to);
        });
    const resetDates = () =>
        updateParams((params) => {
            params.delete("from");
            params.delete("to");
        });

    const handleSelectChange = (key, value) => {
        updateParams((params) => {
            if (value) params.set(key, value);
            else params.delete(key);
        });
    };

    const hasFilters = Boolean(fromParam || toParam || sprintId || milestoneId);
    const shownFrom = fromParam || report?.from || "";
    const shownTo = toParam || report?.to || "";
    const riskLinks = progressRiskLinks(workspace, project, { sprintId, milestoneId });

    const typeRows = (report?.byType ?? []).map((row) => ({
        ...row,
        key: row.type,
        label: typeLabel(row.type),
        tone: TASK_TYPES[row.type]?.tone ?? "text.disabled",
    }));
    const priorityRows = (report?.byPriority ?? []).map((row) => ({
        ...row,
        key: row.priority,
        label: priorityLabel(row.priority),
        tone: TASK_PRIORITIES[row.priority]?.tone ?? "text.disabled",
    }));
    const assigneeRows = assigneeChartRows(report?.byAssignee ?? []);
    const totals = { done: report?.summary?.doneTasks ?? 0, total: report?.summary?.totalTasks ?? 0 };

    return (
        <Stack spacing={GAP}>
            {/* title and filters on one line; on phones the filters take their own lines, the dates first */}
            <Box
                sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    columnGap: 2,
                    rowGap: 1.5,
                }}
            >
                <Typography variant="h5" component="h2">
                    {title}
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, width: { xs: "100%", sm: "auto" } }}>
                    <ProgressDateRange
                        from={shownFrom}
                        to={shownTo}
                        label={trendRangeLabel(shownFrom, shownTo, new Date().getFullYear())}
                        custom={Boolean(fromParam || toParam)}
                        onApply={applyDates}
                        onReset={resetDates}
                        sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" } }}
                    />
                    {scrum && (
                        <FilterSelect
                            name="Sprint"
                            allLabel="All sprints"
                            value={sprintId}
                            options={(options.data?.sprints ?? []).map((sprint) => ({
                                value: String(sprint.id),
                                label: sprint.name,
                                note: SPRINT_STATUS[sprint.status]?.label,
                            }))}
                            onChange={(value) => handleSelectChange("sprintId", value)}
                            sx={SELECT_SX}
                        />
                    )}
                    <FilterSelect
                        name="Milestone"
                        allLabel="All milestones"
                        value={milestoneId}
                        options={(options.data?.milestones ?? []).map((milestone) => ({
                            value: String(milestone.id),
                            label: milestone.name,
                        }))}
                        onChange={(value) => handleSelectChange("milestoneId", value)}
                        sx={SELECT_SX}
                    />
                    {hasFilters && (
                        <Button variant="text" color="inherit" onClick={() => setSearchParams({})} sx={{ height: FILTER_HEIGHT, color: "text.secondary" }}>
                            Reset filters
                        </Button>
                    )}
                    <ToggleButtonGroup
                        exclusive
                        value={chart}
                        onChange={(_, value) => changeChart(value)}
                        aria-label="Chart style"
                        sx={segmentedSx(FILTER_HEIGHT)}
                    >
                        {CHART_OPTIONS.map(({ value, label, Icon }) => (
                            <ToggleButton key={value} value={value} aria-label={label}>
                                {/* on the icon: a Tooltip around the button would hide it from the group */}
                                <Tooltip title={label}>
                                    <Icon sx={{ fontSize: 18 }} />
                                </Tooltip>
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                    {/* the file follows the same filters as the screen */}
                    <ExportButton
                        onExport={(format) => exportProjectReport(project, "progress", format, queryParams)}
                        disabled={Boolean(rangeError)}
                        sx={{ height: FILTER_HEIGHT }}
                    />
                </Box>
            </Box>

            {options.error && (
                <Alert
                    severity="error"
                    action={
                        <Button color="inherit" size="small" onClick={options.reload}>
                            Try again
                        </Button>
                    }
                >
                    {OPTIONS_ERROR}
                </Alert>
            )}

            {rangeError ? (
                <Alert severity="error">{rangeError}</Alert>
            ) : !report ? (
                <LoadState loading={!reportState.error} error={reportState.error} onRetry={reportState.reload} rows={6} />
            ) : (
                <Stack spacing={GAP} sx={{ opacity: reportState.loading ? 0.65 : 1 }}>
                    <ProgressSummary
                        summary={report.summary ?? {}}
                        risks={progressRiskRows(report.risks, riskLinks)}
                        chart={chart}
                        sx={reveal(0)}
                    />
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
                            gap: GAP,
                            ...reveal(1),
                        }}
                    >
                        <BreakdownCard title="By type" column="Type" rows={typeRows} chart={chart} {...totals} />
                        <BreakdownCard title="By priority" column="Priority" rows={priorityRows} chart={chart} {...totals} />
                        <BreakdownCard
                            title="By assignee"
                            note="Shared tasks count once for each assignee; the chart shows assignments."
                            column="Name"
                            rows={assigneeRows}
                            segments={assigneeSegments(assigneeRows)}
                            chart={chart}
                            {...totals}
                            sx={{ gridColumn: { md: "1 / -1", lg: "auto" } }}
                        />
                    </Box>
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
                            gap: GAP,
                            ...reveal(2),
                        }}
                    >
                        <Paper variant="outlined" sx={{ p: 2.5, minWidth: 0, display: "flex", flexDirection: "column" }}>
                            <ProgressTrendChart trend={report.trend ?? []} />
                        </Paper>
                        <ProgressMilestones
                            workspace={workspace}
                            project={project}
                            milestones={report.milestones ?? []}
                            filtered={Boolean(milestoneId)}
                        />
                    </Box>
                </Stack>
            )}
        </Stack>
    );
};

export default ProgressView;
