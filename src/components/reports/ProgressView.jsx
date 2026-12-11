import { Fragment } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Divider,
    LinearProgress,
    Link,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import LoadState from "../general/LoadState";
import DonutChart from "./DonutChart";
import ProgressDateRange from "./ProgressDateRange";
import ProgressTrendChart from "./ProgressTrendChart";
import { getProgressReport } from "../../api/reportsApi";
import { listMilestones } from "../../api/milestonesApi";
import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { TASK_PRIORITIES, TASK_STAGES, TASK_TYPES } from "../../constants/tasks";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { progressLabel } from "../../utils/milestone";
import { milestonePath } from "../../utils/project";
import { sprintFilterSprints } from "../../utils/schedule";
import {
    PROGRESS_ERROR_MESSAGES,
    assigneeProgressText,
    assigneeProgressTitle,
    calendarDay,
    completionBasisText,
    completionText,
    donePercent,
    milestoneStatusMeta,
    priorityLabel,
    progressReportParams,
    progressRiskItems,
    progressRiskLinks,
    progressStatusRows,
    trendRangeLabel,
    typeLabel,
    unestimatedTasksText,
    validateProgressRange,
} from "../../utils/progressReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const OPTIONS_ERROR = "Couldn't load the sprints and milestones, so those filters may be incomplete.";

const CARD_SX = { p: { xs: 2, sm: 3 }, borderRadius: 2, minWidth: 0 };
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const HIDE_ON_PHONE = { display: { xs: "none", sm: "table-cell" } };
// read by screen readers, not shown
const visuallyHidden = {
    position: "absolute",
    width: "1px",
    height: "1px",
    m: "-1px",
    p: 0,
    border: 0,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
};
// the cards' tables sit flush with the card's text: no padding at the outer edges, no line under the last row
const TABLE_SX = {
    "& .MuiTableCell-root": { px: 1 },
    "& .MuiTableCell-root:first-of-type": { pl: 0 },
    "& .MuiTableCell-root:last-of-type": { pr: 0 },
    "& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root": { borderBottom: 0 },
};
// a filter select: half the row each on phones, their own width from tablets up
const SELECT_SX = { flex: { xs: "1 1 0", sm: "0 0 auto" }, minWidth: { xs: 0, sm: 150 }, maxWidth: { sm: 220 } };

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

// the small color square that ties a row to its part of a chart
const Swatch = ({ tone }) => (
    <Box component="span" aria-hidden="true" sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: tone, flexShrink: 0 }} />
);

const CardTitle = ({ children }) => (
    <Typography variant="subtitle1" component="h3" sx={{ mb: 2 }}>
        {children}
    </Typography>
);

// Overall: the done / in progress / to do donut (in the report's basis) beside the same numbers as a table, then
// the risks (links to the lists that show them) and the unestimated tasks
const OverallCard = ({ summary, riskItems, sx }) => {
    const rows = progressStatusRows(summary);
    const byTasks = summary.percentBasis === "TASKS";
    const percent = completionText(summary);
    const basis = completionBasisText(summary);

    return (
        <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, ...sx }}>
            <Box
                sx={{
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: "center",
                    gap: { xs: 2.5, sm: 4 },
                }}
            >
                <Stack spacing={1} sx={{ alignItems: "center" }}>
                    <DonutChart
                        label={`${percent} complete, ${basis.toLowerCase()}`}
                        size={{ xs: 136, sm: 148 }}
                        segments={rows.map((row) => ({
                            key: row.key,
                            label: row.label,
                            value: byTasks ? row.tasks : row.points,
                            tone: TASK_STAGES[row.key].bar,
                        }))}
                    >
                        <Typography variant="h4" component="p" sx={NUMBER_SX}>
                            {percent}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            complete
                        </Typography>
                    </DonutChart>
                    <Typography variant="caption" color="text.secondary">
                        {basis}
                    </Typography>
                </Stack>

                <Table size="small" aria-label="Tasks and points by status" sx={{ ...TABLE_SX, flex: 1, minWidth: 0 }}>
                    <TableHead>
                        <TableRow>
                            <TableCell>Status</TableCell>
                            <TableCell align="right">Tasks</TableCell>
                            <TableCell align="right">Points</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((row) => (
                            <TableRow key={row.key}>
                                <TableCell>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                                        <Swatch tone={TASK_STAGES[row.key].bar} />
                                        {row.label}
                                    </Box>
                                </TableCell>
                                <TableCell align="right" sx={NUMBER_SX}>{row.tasks}</TableCell>
                                <TableCell align="right" sx={NUMBER_SX}>{row.points}</TableCell>
                            </TableRow>
                        ))}
                        <TableRow sx={{ "& .MuiTableCell-root": { typography: "subtitle1" } }}>
                            <TableCell>Total</TableCell>
                            <TableCell align="right" sx={NUMBER_SX}>{summary.totalTasks}</TableCell>
                            <TableCell align="right" sx={NUMBER_SX}>{summary.totalPoints}</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </Box>

            <Divider sx={{ my: 2 }} />

            <Typography variant="body2" color="text.secondary">
                Risks:{" "}
                {riskItems.length === 0
                    ? "none"
                    : riskItems.map((item, index) => (
                        <Fragment key={item.id}>
                            {index > 0 && " · "}
                            <Link component={RouterLink} to={item.to}>
                                {item.text}
                            </Link>
                        </Fragment>
                    ))}
            </Typography>
            {summary.unestimatedTasks > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    {unestimatedTasksText(summary.unestimatedTasks)}
                </Typography>
            )}
        </Paper>
    );
};

// By type / By priority: a donut of each value's tasks beside a legend with done / total for each
const BreakdownCard = ({ title, rows, total, sx }) => (
    <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, ...sx }}>
        <CardTitle>{title}</CardTitle>
        {rows.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
                No tasks
            </Typography>
        ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 2, sm: 3 } }}>
                <DonutChart
                    label={`${title}: ${rows.map((row) => `${row.label} ${row.totalTasks}`).join(", ")}`}
                    size={{ xs: 96, sm: 112 }}
                    segments={rows.map((row) => ({ key: row.key, label: row.label, value: row.totalTasks, tone: row.tone }))}
                >
                    <Typography variant="h5" component="p" sx={NUMBER_SX}>
                        {total}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {total === 1 ? "task" : "tasks"}
                    </Typography>
                </DonutChart>
                <Box component="ul" sx={{ flex: 1, minWidth: 0, m: 0, p: 0, listStyle: "none" }}>
                    {rows.map((row, index) => (
                        <Box
                            component="li"
                            key={row.key}
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1.25,
                                py: 1,
                                ...(index > 0 && { borderTop: 1, borderColor: "divider" }),
                            }}
                        >
                            <Swatch tone={row.tone} />
                            <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                                {row.label}
                            </Typography>
                            <Tooltip title={`${row.doneTasks} of ${row.totalTasks} done`}>
                                <Typography variant="body2" sx={NUMBER_SX}>
                                    {row.doneTasks} / {row.totalTasks}
                                    <Box component="span" sx={visuallyHidden}> done</Box>
                                </Typography>
                            </Tooltip>
                        </Box>
                    ))}
                </Box>
            </Box>
        )}
    </Paper>
);

const AssigneeBar = ({ row, sx }) => {
    const percent = donePercent(row.doneTasks, row.totalTasks);
    return (
        <LinearProgress
            variant="determinate"
            color="success"
            value={percent}
            aria-label={`${row.name}: ${percent}% of tasks done`}
            sx={{ height: 4, borderRadius: 2, bgcolor: "action.hover", "& .MuiLinearProgress-bar": { borderRadius: 2 }, ...sx }}
        />
    );
};

// By assignee: each person's done / total tasks as a bar and as numbers (with the points they finished); on phones
// the bar moves under the name so the numbers keep their room
const AssigneeCard = ({ rows, sx }) => (
    <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, ...sx }}>
        <CardTitle>By assignee</CardTitle>
        {rows.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
                No tasks
            </Typography>
        ) : (
            <Table size="small" aria-label="Tasks done by assignee" sx={TABLE_SX}>
                <TableHead>
                    <TableRow>
                        <TableCell>Name</TableCell>
                        <TableCell sx={{ ...HIDE_ON_PHONE, width: "45%" }}>
                            <Box component="span" sx={visuallyHidden}>Progress</Box>
                        </TableCell>
                        <TableCell align="right">Done / total</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow key={row.userId ?? "unassigned"}>
                            <TableCell sx={{ color: row.userId == null ? "text.secondary" : "text.primary" }}>
                                {row.name}
                                <AssigneeBar row={row} sx={{ display: { xs: "block", sm: "none" }, mt: 1 }} />
                            </TableCell>
                            <TableCell sx={HIDE_ON_PHONE}>
                                <AssigneeBar row={row} />
                            </TableCell>
                            <TableCell align="right" sx={{ ...NUMBER_SX, verticalAlign: { xs: "top", sm: "middle" } }}>
                                <Tooltip title={assigneeProgressTitle(row)}>
                                    <span>{assigneeProgressText(row)}</span>
                                </Tooltip>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        )}
    </Paper>
);

// Milestones: name (to its page), target, the backend's status and done / total tasks; on phones the target moves
// under the name
const MilestonesCard = ({ workspace, project, milestones, sx }) => {
    const year = new Date().getFullYear();
    return (
        <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, ...sx }}>
            <CardTitle>Milestones</CardTitle>
            {milestones.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    No milestones in this project.
                </Typography>
            ) : (
                <Table size="small" aria-label="Milestones" sx={TABLE_SX}>
                    <TableHead>
                        <TableRow>
                            <TableCell>Name</TableCell>
                            <TableCell sx={HIDE_ON_PHONE}>Target</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell align="right">Done</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {milestones.map((milestone) => {
                            const status = milestoneStatusMeta(milestone.status);
                            const target = calendarDay(milestone.targetDate, year);
                            const progress = milestone.progress;
                            return (
                                <TableRow key={milestone.id}>
                                    <TableCell sx={{ overflowWrap: "anywhere" }}>
                                        <Link component={RouterLink} to={milestonePath(workspace, project, milestone.id)}>
                                            {milestone.name}
                                        </Link>
                                        {target && (
                                            <Typography
                                                variant="caption"
                                                color="text.secondary"
                                                sx={{ display: { xs: "block", sm: "none" }, mt: 0.25 }}
                                            >
                                                Target {target}
                                            </Typography>
                                        )}
                                    </TableCell>
                                    <TableCell sx={{ ...HIDE_ON_PHONE, whiteSpace: "nowrap" }}>{target || "–"}</TableCell>
                                    <TableCell sx={{ color: status.tone, whiteSpace: "nowrap" }}>{status.label}</TableCell>
                                    <TableCell align="right" sx={NUMBER_SX}>
                                        {progress ? (
                                            <Tooltip title={progressLabel(progress)}>
                                                <span>
                                                    {progress.doneTasks} / {progress.totalTasks}
                                                </span>
                                            </Tooltip>
                                        ) : (
                                            "–"
                                        )}
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            )}
        </Paper>
    );
};

// Reports → Progress (R22, PMP-55, backend reports-docs.md §4). Scrum and Kanban.
// Filters (from, to, sprintId, milestoneId) live in the URL query string so shared links reproduce the exact report.
// One column of cards on phones; from md up By type and By priority sit side by side.
const ProgressView = ({ workspace, project, title }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const scrum = project.template === "SCRUM";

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

    return (
        <Stack spacing={2.5} sx={{ maxWidth: 1100 }}>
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
                <Typography variant="h6" component="h2">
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
                        sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" }, minWidth: { sm: 170 } }}
                    />
                    {scrum && (
                        <TextField
                            select
                            size="small"
                            value={sprintId}
                            onChange={(e) => handleSelectChange("sprintId", e.target.value)}
                            slotProps={{ select: { displayEmpty: true, SelectDisplayProps: { "aria-label": "Sprint" } } }}
                            sx={SELECT_SX}
                        >
                            <MenuItem value="">All sprints</MenuItem>
                            {(options.data?.sprints ?? []).map((sprint) => (
                                <MenuItem key={sprint.id} value={String(sprint.id)}>
                                    {sprint.status === "CANCELLED" ? `${sprint.name} (Cancelled)` : sprint.name}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                    <TextField
                        select
                        size="small"
                        value={milestoneId}
                        onChange={(e) => handleSelectChange("milestoneId", e.target.value)}
                        slotProps={{ select: { displayEmpty: true, SelectDisplayProps: { "aria-label": "Milestone" } } }}
                        sx={SELECT_SX}
                    >
                        <MenuItem value="">All milestones</MenuItem>
                        {(options.data?.milestones ?? []).map((milestone) => (
                            <MenuItem key={milestone.id} value={String(milestone.id)}>
                                {milestone.name}
                            </MenuItem>
                        ))}
                    </TextField>
                    {hasFilters && (
                        <Button variant="text" onClick={() => setSearchParams({})} sx={{ height: 40 }}>
                            Reset filters
                        </Button>
                    )}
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
                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
                        gap: { xs: 2, sm: 2.5 },
                        opacity: reportState.loading ? 0.65 : 1,
                    }}
                >
                    <OverallCard
                        summary={report.summary ?? {}}
                        riskItems={progressRiskItems(report.risks, riskLinks)}
                        sx={{ gridColumn: "1 / -1", ...reveal(0) }}
                    />
                    <BreakdownCard title="By type" rows={typeRows} total={report.summary?.totalTasks ?? 0} sx={reveal(1)} />
                    <BreakdownCard title="By priority" rows={priorityRows} total={report.summary?.totalTasks ?? 0} sx={reveal(1)} />
                    <AssigneeCard rows={report.byAssignee ?? []} sx={{ gridColumn: "1 / -1", ...reveal(2) }} />
                    <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, gridColumn: "1 / -1", ...reveal(3) }}>
                        <ProgressTrendChart trend={report.trend ?? []} />
                    </Paper>
                    <MilestonesCard
                        workspace={workspace}
                        project={project}
                        milestones={report.milestones ?? []}
                        sx={{ gridColumn: "1 / -1", ...reveal(4) }}
                    />
                </Box>
            )}
        </Stack>
    );
};

export default ProgressView;
