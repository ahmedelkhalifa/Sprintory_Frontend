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
import ToneChip from "../general/ToneChip";
import DonutChart from "./DonutChart";
import ExportButton from "./ExportButton";
import ProgressDateRange from "./ProgressDateRange";
import ProgressTrendChart from "./ProgressTrendChart";
import { getProgressReport } from "../../api/reportsApi";
import { exportProjectReport } from "../../api/exportsApi";
import { listMilestones } from "../../api/milestonesApi";
import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { progressLabel } from "../../utils/milestone";
import { milestonePath, projectMilestonesPath } from "../../utils/project";
import { sprintFilterSprints } from "../../utils/schedule";
import {
    PROGRESS_ERROR_MESSAGES,
    assigneeChartRows,
    assigneeProgressText,
    assigneeProgressTitle,
    assigneeSegments,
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
    urgentMilestones,
    validateProgressRange,
} from "../../utils/progressReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const OPTIONS_ERROR = "Couldn't load the sprints and milestones, so those filters may be incomplete.";

const GAP = { xs: 2, sm: 2.5 };
const CARD_SX = { p: { xs: 2, sm: 2.5 }, borderRadius: 2, minWidth: 0 };
// the overall card's stages: To do has a hue of its own here, since a gray part didn't show beside the others
const STATUS_TONES = { DONE: "success.main", IN_PROGRESS: "info.main", TODO: "chart.todo" };
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
// the cards' tables sit flush with the card's text: no padding at the outer edges, no line under the last row
const TABLE_SX = {
    "& .MuiTableCell-root": { px: 1 },
    "& .MuiTableCell-root:first-of-type": { pl: 0 },
    "& .MuiTableCell-root:last-of-type": { pr: 0 },
    "& .MuiTableBody-root .MuiTableRow-root:last-of-type .MuiTableCell-root": { borderBottom: 0 },
};
// the header's compact boxes (32px high), soft blue like a selected filter (navActive fill and text, no border; the
// focus ring still shows) and like the date box beside them; the hidden border also needs the theme's long hover
// selector, or it turns gray under the pointer. Half the row each on phones, their own width from tablets up
const FILTER_SX = {
    "& .MuiInputBase-root": { height: 32, typography: "body2" },
    "& .MuiOutlinedInput-root": {
        color: "navActive.text",
        bgcolor: "navActive.background",
        fontWeight: "fontWeightMedium",
        "&:hover": { bgcolor: "navActive.hover" },
    },
    "& .MuiOutlinedInput-notchedOutline, & .MuiOutlinedInput-root:hover:not(.Mui-focused):not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline":
        { borderColor: "transparent" },
    "& .MuiSelect-icon": { color: "navActive.text" },
};
const SELECT_SX = { ...FILTER_SX, flex: { xs: "1 1 0", sm: "0 0 auto" }, minWidth: { xs: 0, sm: 140 }, maxWidth: { sm: 220 } };
const LIST_SX = { m: 0, p: 0, listStyle: "none" };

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
    <Typography variant="subtitle1" component="h3" sx={{ mb: 1.5 }}>
        {children}
    </Typography>
);

const NoTasks = ({ children = "No tasks" }) => (
    <Typography variant="body2" color="text.secondary">
        {children}
    </Typography>
);

// one risk on one line: a dot, the label and the count at the end, all in the risk's own color (overdue red,
// blocked orange, conflicts purple); with tasks the label opens their list, at 0 the line is gray and not a link
const RiskRow = ({ item }) => {
    const active = item.count > 0;
    const tone = active ? item.tone : "text.secondary";
    return (
        <Box component="li" sx={{ display: "flex", alignItems: "center", gap: 1.25, minHeight: 24, typography: "body1" }}>
            <Box
                component="span"
                aria-hidden="true"
                sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: active ? item.tone : "text.disabled" }}
            />
            {active ? (
                <Link component={RouterLink} to={item.to} underline="hover" sx={{ color: tone, minWidth: 0 }}>
                    {item.label}
                </Link>
            ) : (
                <Box component="span" sx={{ color: tone, minWidth: 0 }}>
                    {item.label}
                </Box>
            )}
            <Box component="span" sx={{ ml: "auto", pl: 1, color: tone, fontWeight: active ? 600 : 400, ...NUMBER_SX }}>
                {item.count}
            </Box>
        </Box>
    );
};

// Overall: the done / in progress / to do donut (in the report's basis) beside the same numbers as a table, and
// under a line the unestimated tasks when there are any
const OverallCard = ({ summary, sx }) => {
    const rows = progressStatusRows(summary);
    const byTasks = summary.percentBasis === "TASKS";
    const percent = completionText(summary);
    const basis = completionBasisText(summary);

    return (
        // when the side card beside it is taller, the chart and table sit in the middle of the extra height instead
        // of leaving it empty at the bottom
        <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, display: "flex", flexDirection: "column", ...sx }}>
            <Box
                sx={{
                    flex: 1,
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: "center",
                    justifyContent: "center",
                    gap: { xs: 2.5, sm: 4 },
                }}
            >
                <Stack spacing={1} sx={{ alignItems: "center" }}>
                    <DonutChart
                        label={`${percent} complete, ${basis.toLowerCase()}`}
                        size={132}
                        thickness={17}
                        segments={rows.map((row) => ({
                            key: row.key,
                            label: row.label,
                            value: byTasks ? row.tasks : row.points,
                            tone: STATUS_TONES[row.key],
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
                                        <Swatch tone={STATUS_TONES[row.key]} />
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

            {summary.unestimatedTasks > 0 && (
                <>
                    <Divider sx={{ my: 2 }} />
                    <Typography variant="body2" color="text.secondary">
                        {unestimatedTasksText(summary.unestimatedTasks)}
                    </Typography>
                </>
            )}
        </Paper>
    );
};

const taskCount = (row) => `${row.doneTasks} / ${row.totalTasks}`;

// By type / By priority / By assignee: a donut of each value's tasks beside a small table of done / total for each.
// When the card is narrower than the donut plus `tableWidth` (By assignee in the side column, phones), the table
// moves under the donut. `segments` overrides the donut's parts; `valueTitle` adds a tooltip to the numbers.
// A card taller than its content (a shorter list beside a longer one) keeps it in the middle, not a gap at the bottom.
const BreakdownCard = ({ title, column, rows, total, segments, valueText = taskCount, valueTitle, tableWidth = 200, sx }) => (
    <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, display: "flex", flexDirection: "column", ...sx }}>
        <CardTitle>{title}</CardTitle>
        {rows.length === 0 ? (
            <NoTasks />
        ) : (
            <Box
                sx={{
                    flex: 1,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    alignContent: "center",
                    justifyContent: "center",
                    gap: 2,
                }}
            >
                <DonutChart
                    label={`${title}: ${rows.map((row) => `${row.label} ${row.totalTasks}`).join(", ")}`}
                    size={96}
                    thickness={13}
                    segments={
                        segments ?? rows.map((row) => ({ key: row.key, label: row.label, value: row.totalTasks, tone: row.tone }))
                    }
                >
                    <Typography variant="h5" component="p" sx={NUMBER_SX}>
                        {total}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                        {total === 1 ? "task" : "tasks"}
                    </Typography>
                </DonutChart>
                <Table
                    size="small"
                    aria-label={`Tasks done ${title.toLowerCase()}`}
                    sx={{ ...TABLE_SX, flex: `1 1 ${tableWidth}px`, minWidth: 0 }}
                >
                    <TableHead>
                        <TableRow>
                            <TableCell>{column}</TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>Done / total</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((row) => (
                            <TableRow key={row.key}>
                                <TableCell>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                                        <Swatch tone={row.tone} />
                                        <Box
                                            component="span"
                                            sx={{ color: row.muted ? "text.secondary" : "text.primary", minWidth: 0, overflowWrap: "anywhere" }}
                                        >
                                            {row.label}
                                        </Box>
                                    </Box>
                                </TableCell>
                                <TableCell align="right" sx={NUMBER_SX}>
                                    {valueTitle ? (
                                        <Tooltip title={valueTitle(row)}>
                                            <span>{valueText(row)}</span>
                                        </Tooltip>
                                    ) : (
                                        valueText(row)
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>
        )}
    </Paper>
);

// the bar's color by the milestone's state: overdue red, upcoming blue, no tasks gray
const MILESTONE_BAR_TONES = { OVERDUE: "error.main", UPCOMING: "primary.main", EMPTY: "text.disabled" };

// one milestone: its name (to its page) and its state as a lozenge, a progress bar, then the target date and how
// many of its tasks are done (the points too in a tooltip, when it counts points)
const MilestoneItem = ({ workspace, project, milestone, year }) => {
    const status = milestoneStatusMeta(milestone.status);
    const target = calendarDay(milestone.targetDate, year);
    const progress = milestone.progress;
    const percent = progress?.percent ?? donePercent(progress?.doneTasks ?? 0, progress?.totalTasks ?? 0);
    return (
        <li>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minHeight: 22 }}>
                <Link
                    component={RouterLink}
                    to={milestonePath(workspace, project, milestone.id)}
                    variant="body1"
                    underline="hover"
                    noWrap
                    title={milestone.name}
                    sx={{ minWidth: 0, fontWeight: "fontWeightMedium" }}
                >
                    {milestone.name}
                </Link>
                <Box sx={{ ml: "auto", flexShrink: 0, display: "flex" }}>
                    <ToneChip label={status.label} tone={status.tone} />
                </Box>
            </Box>
            <LinearProgress
                variant="determinate"
                value={percent}
                aria-label={`${milestone.name}: ${percent}% done`}
                sx={{
                    mt: 1,
                    height: 6,
                    borderRadius: 3,
                    bgcolor: "tint.neutral.background",
                    "& .MuiLinearProgress-bar": {
                        borderRadius: 3,
                        bgcolor: MILESTONE_BAR_TONES[milestone.status] ?? "primary.main",
                    },
                }}
            />
            <Box sx={{ mt: 1, display: "flex", justifyContent: "space-between", gap: 1.5 }}>
                <Typography variant="caption" color="text.secondary" sx={NUMBER_SX}>
                    {target ? `Due ${target}` : "No due date"}
                </Typography>
                {progress && progress.totalTasks > 0 && (
                    <Tooltip title={progress.basis === "POINTS" ? progressLabel(progress) : ""}>
                        <Typography variant="caption" color="text.secondary" sx={NUMBER_SX}>
                            {progress.doneTasks} of {progress.totalTasks} done
                        </Typography>
                    </Tooltip>
                )}
            </Box>
        </li>
    );
};

// The side card: Attention (overdue, blocked and conflicting tasks, always in that order), then the milestones, kept
// short however many there are: the three most urgent open ones and, when there are more, a link to the full list on
// the Overview. `filtered`: the report is narrowed to one milestone, so its list doesn't hold them all
const AttentionCard = ({ workspace, project, riskItems, milestones, filtered, sx }) => {
    const year = new Date().getFullYear();
    const shown = urgentMilestones(milestones);
    const more = filtered || milestones.length > shown.length;
    const viewAll = filtered || milestones.length === 1 ? "View all milestones" : `View all ${milestones.length} milestones`;
    return (
        <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, display: "flex", flexDirection: "column", ...sx }}>
            <CardTitle>Attention</CardTitle>
            <Stack component="ul" spacing={0.5} sx={LIST_SX}>
                {riskItems.map((item) => (
                    <RiskRow key={item.id} item={item} />
                ))}
            </Stack>

            <Typography
                variant="caption"
                component="h3"
                color="text.secondary"
                sx={{ display: "block", mt: 3, mb: 1.25, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase" }}
            >
                Milestones
            </Typography>
            {milestones.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    No milestones in this project.
                </Typography>
            ) : shown.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    Every milestone is done.
                </Typography>
            ) : (
                <Stack component="ul" spacing={2} sx={LIST_SX}>
                    {shown.map((milestone) => (
                        <MilestoneItem key={milestone.id} workspace={workspace} project={project} milestone={milestone} year={year} />
                    ))}
                </Stack>
            )}
            {more && milestones.length > 0 && (
                <Link
                    component={RouterLink}
                    to={projectMilestonesPath(workspace, project)}
                    variant="body2"
                    underline="hover"
                    sx={{ mt: "auto", pt: 2, alignSelf: "flex-start", fontWeight: "fontWeightMedium" }}
                >
                    {viewAll}{" "}
                    <span aria-hidden="true">→</span>
                </Link>
            )}
        </Paper>
    );
};

// Reports → Progress (R22, PMP-55, backend reports-docs.md §4). Scrum and Kanban.
// Filters (from, to, sprintId, milestoneId) live in the URL query string so shared links reproduce the exact report.
// From lg a grid: overall | Attention and Milestones, By type and By priority | By assignee, then the weekly chart at
// full width. Below lg one column: overall, Attention and Milestones, By type, By priority, By assignee, the chart.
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
    const assigneeRows = assigneeChartRows(report?.byAssignee ?? []);
    const totalTasks = report?.summary?.totalTasks ?? 0;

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
                        sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" }, minWidth: { sm: 150 } }}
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
                        <Button variant="text" onClick={() => setSearchParams({})} sx={{ height: 32 }}>
                            Reset filters
                        </Button>
                    )}
                    {/* the file follows the same filters as the screen */}
                    <ExportButton
                        onExport={(format) => exportProjectReport(project, "progress", format, queryParams)}
                        disabled={Boolean(rangeError)}
                        sx={{ height: 32 }}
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
                <Box
                    sx={{
                        display: { xs: "flex", lg: "grid" },
                        flexDirection: "column",
                        // rows, so each side card is as tall as the cards beside it, and the weekly chart under both
                        // columns at full width: no corner of the page stays empty
                        gridTemplateColumns: "minmax(0, 7fr) minmax(300px, 3fr)",
                        gridTemplateAreas: '"overall attention" "breakdown assignee" "trend trend"',
                        gap: GAP,
                        opacity: reportState.loading ? 0.65 : 1,
                    }}
                >
                    <OverallCard
                        summary={report.summary ?? {}}
                        sx={{ gridArea: "overall", order: { xs: 1, lg: 0 }, ...reveal(0) }}
                    />
                    <Box
                        sx={{
                            gridArea: "breakdown",
                            order: { xs: 3, lg: 0 },
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
                            gap: GAP,
                            ...reveal(1),
                        }}
                    >
                        <BreakdownCard title="By type" column="Type" rows={typeRows} total={totalTasks} />
                        <BreakdownCard title="By priority" column="Priority" rows={priorityRows} total={totalTasks} />
                    </Box>

                    {/* the side column; on phones Attention comes right after the overall card, so the risks stay near
                        the top */}
                    <AttentionCard
                        workspace={workspace}
                        project={project}
                        riskItems={progressRiskItems(report.risks, riskLinks)}
                        milestones={report.milestones ?? []}
                        filtered={Boolean(milestoneId)}
                        sx={{ gridArea: "attention", order: { xs: 2, lg: 0 }, ...reveal(1) }}
                    />
                    <BreakdownCard
                        title="By assignee"
                        column="Name"
                        rows={assigneeRows}
                        segments={assigneeSegments(assigneeRows)}
                        total={totalTasks}
                        valueText={assigneeProgressText}
                        valueTitle={assigneeProgressTitle}
                        tableWidth={240}
                        sx={{ gridArea: "assignee", order: { xs: 4, lg: 0 }, ...reveal(2) }}
                    />

                    <Paper variant="outlined" elevation={0} sx={{ ...CARD_SX, gridArea: "trend", order: { xs: 5, lg: 0 }, ...reveal(2) }}>
                        <ProgressTrendChart trend={report.trend ?? []} />
                    </Paper>
                </Box>
            )}
        </Stack>
    );
};

export default ProgressView;
