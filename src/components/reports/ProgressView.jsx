import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    LinearProgress,
    Link,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import ProgressTrendChart from "./ProgressTrendChart";
import { getProgressReport } from "../../api/reportsApi";
import ExportButton from "./ExportButton";
import { exportProjectReport } from "../../api/exportsApi";
import { listMilestones } from "../../api/milestonesApi";
import { listEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { formatDate } from "../../utils/format";
import { progressLabel } from "../../utils/milestone";
import { milestonePath } from "../../utils/project";
import { sprintFilterSprints } from "../../utils/schedule";
import {
    PROGRESS_ERROR_MESSAGES,
    milestoneStatusMeta,
    priorityLabel,
    progressReportParams,
    progressRiskLinks,
    progressSummaryText,
    typeLabel,
    unestimatedTasksText,
    validateProgressRange,
} from "../../utils/progressReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const FIELD_SX = { minWidth: { xs: "100%", sm: 170 }, "& .MuiOutlinedInput-root": { bgcolor: "background.paper" } };
const OPTIONS_ERROR = "Couldn't load the sprints and milestones, so those filters may be incomplete.";

const loadFilterOptions = async (project, signal) => {
    const scrum = project.template === "SCRUM";
    const [current, ended, milestones] = await Promise.all([
        scrum ? listSprints(project.id, signal) : [],
        scrum ? listEndedSprints(project.id, signal) : [],
        listMilestones(project.id, signal),
    ]);
    return {
        sprints: sprintFilterSprints(current, ended),
        milestones: milestones?.milestones ?? [],
    };
};

// One breakdown card (by type, by priority, or by assignee): done versus total tasks (and points when estimated)
const BreakdownCard = ({ title, rows, labelOf, emptyText = "No tasks" }) => (
    <Paper variant="outlined" elevation={0} sx={{ p: 2, borderRadius: 2, minWidth: 0 }}>
        <Typography variant="subtitle1" component="h3" sx={{ mb: 1.5 }}>
            {title}
        </Typography>
        {rows.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
                {emptyText}
            </Typography>
        ) : (
            <Stack spacing={1.5}>
                {rows.map((row) => {
                    const total = row.totalPoints > 0 ? row.totalPoints : row.totalTasks;
                    const done = row.totalPoints > 0 ? row.donePoints : row.doneTasks;
                    const percent = total > 0 ? Math.round((done * 100) / total) : 0;
                    return (
                        <Box key={row.key}>
                            <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, mb: 0.5 }}>
                                <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                                    {labelOf(row)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                                    {row.doneTasks} / {row.totalTasks} tasks
                                    {row.totalPoints > 0 ? ` · ${row.donePoints} / ${row.totalPoints} pts` : ""}
                                </Typography>
                            </Box>
                            <LinearProgress
                                variant="determinate"
                                value={percent}
                                aria-label={`${labelOf(row)}: ${percent}% complete`}
                                sx={{ height: 6, borderRadius: 3, bgcolor: "action.hover" }}
                            />
                        </Box>
                    );
                })}
            </Stack>
        )}
    </Paper>
);

// One risk counter: links to the matching list or Timeline when count > 0, plain card when 0 (reports-docs.md §9.1)
const RiskCard = ({ label, count, to, Icon, tone }) => {
    const active = count > 0;
    const content = (
        <Paper
            variant="outlined"
            elevation={0}
            sx={{
                p: 2,
                borderRadius: 2,
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                ...(active && {
                    transition: "border-color 150ms ease, background-color 150ms ease",
                    "&:hover": { borderColor: "text.disabled", bgcolor: "action.hover" },
                }),
            }}
        >
            <Icon sx={{ color: active ? tone : "text.disabled", fontSize: 22 }} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="h6" component="p" sx={{ color: active ? tone : "text.primary", fontVariantNumeric: "tabular-nums" }}>
                    {count}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    {label}
                </Typography>
            </Box>
            {active && (
                <Typography variant="caption" sx={{ color: "navActive.text", fontWeight: 600, flexShrink: 0 }}>
                    View
                </Typography>
            )}
        </Paper>
    );

    if (!active) return content;
    return (
        <Link component={RouterLink} to={to} underline="none" color="inherit" sx={{ display: "block" }}>
            {content}
        </Link>
    );
};

// Reports → Progress (R22, PMP-55, backend reports-docs.md §4). Scrum and Kanban.
// Filters (from, to, sprintId, milestoneId) live in the URL query string so shared links reproduce the exact report.
const ProgressView = ({ workspace, project }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const scrum = project.template === "SCRUM";

    const fromParam = searchParams.get("from") ?? "";
    const toParam = searchParams.get("to") ?? "";
    const sprintId = scrum ? (searchParams.get("sprintId") ?? "") : "";
    const milestoneId = searchParams.get("milestoneId") ?? "";

    // Draft date state lets the user pick one boundary before the second without firing a 400 request
    const [draftDates, setDraftDates] = useState(null);
    const effectiveFrom = draftDates ? draftDates.from : fromParam;
    const effectiveTo = draftDates ? draftDates.to : toParam;
    const rangeError = validateProgressRange({ from: effectiveFrom, to: effectiveTo });

    const queryParams = progressReportParams({
        from: fromParam,
        to: toParam,
        sprintId,
        milestoneId,
    });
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

    const handleDateChange = (field, value) => {
        const baseFrom = effectiveFrom || report?.from || "";
        const baseTo = effectiveTo || report?.to || "";
        const nextFrom = field === "from" ? value : baseFrom;
        const nextTo = field === "to" ? value : baseTo;

        if (!nextFrom && !nextTo) {
            setDraftDates(null);
            updateParams((params) => {
                params.delete("from");
                params.delete("to");
            });
            return;
        }

        if (!nextFrom || !nextTo) {
            setDraftDates({ from: nextFrom, to: nextTo });
            return;
        }

        setDraftDates(null);
        updateParams((params) => {
            params.set("from", nextFrom);
            params.set("to", nextTo);
        });
    };

    const handleSelectChange = (key, value) => {
        updateParams((params) => {
            if (value) params.set(key, value);
            else params.delete(key);
        });
    };

    const hasFilters = Boolean(fromParam || toParam || sprintId || milestoneId || draftDates);
    const clearFilters = () => {
        setDraftDates(null);
        setSearchParams({});
    };

    const displayedFrom = draftDates ? draftDates.from : (fromParam || report?.from || "");
    const displayedTo = draftDates ? draftDates.to : (toParam || report?.to || "");
    const riskLinks = progressRiskLinks(workspace, project, { sprintId, milestoneId });

    return (
        <Stack spacing={2.5}>
            {/* Filters kept in URL query string (AC 3) */}
            <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                <TextField
                    type="date"
                    size="small"
                    label="Trend from"
                    value={displayedFrom}
                    onChange={(e) => handleDateChange("from", e.target.value)}
                    error={Boolean(rangeError)}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={FIELD_SX}
                />
                <TextField
                    type="date"
                    size="small"
                    label="Trend to"
                    value={displayedTo}
                    onChange={(e) => handleDateChange("to", e.target.value)}
                    error={Boolean(rangeError)}
                    helperText={rangeError}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={FIELD_SX}
                />
                {scrum && (
                    <TextField
                        select
                        size="small"
                        label="Sprint"
                        value={sprintId}
                        onChange={(e) => handleSelectChange("sprintId", e.target.value)}
                        sx={FIELD_SX}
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
                    label="Milestone"
                    value={milestoneId}
                    onChange={(e) => handleSelectChange("milestoneId", e.target.value)}
                    sx={FIELD_SX}
                >
                    <MenuItem value="">All milestones</MenuItem>
                    {(options.data?.milestones ?? []).map((milestone) => (
                        <MenuItem key={milestone.id} value={String(milestone.id)}>
                            {milestone.name}
                        </MenuItem>
                    ))}
                </TextField>
                {hasFilters && (
                    <Button variant="outlined" color="inherit" onClick={clearFilters} sx={{ height: 40 }}>
                        Reset filters
                    </Button>
                )}
                {/* the file follows the same filters as the screen */}
                <ExportButton
                    onExport={(format) => exportProjectReport(project, "progress", format, queryParams)}
                    disabled={Boolean(rangeError)}
                    sx={{ ml: "auto", height: 40 }}
                />
            </Stack>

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

            {!report ? (
                <LoadState loading={!reportState.error} error={reportState.error} onRetry={reportState.reload} rows={6} />
            ) : (
                <Stack spacing={2.5} sx={{ opacity: reportState.loading ? 0.65 : 1 }}>
                    {/* Summary */}
                    <Paper variant="outlined" elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2, ...reveal(0) }}>
                        {(() => {
                            const summary = report.summary;
                            const text = progressSummaryText(summary);
                            const stats = [
                                {
                                    label: "Done",
                                    tasks: summary.doneTasks,
                                    points: summary.donePoints,
                                    tone: "success.main",
                                },
                                {
                                    label: "In progress",
                                    tasks: summary.inProgressTasks,
                                    points: summary.inProgressPoints,
                                    tone: "info.main",
                                },
                                {
                                    label: "To do",
                                    tasks: summary.todoTasks,
                                    points: summary.todoPoints,
                                    tone: "text.secondary",
                                },
                            ];
                            return (
                                <Stack spacing={2}>
                                    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
                                        <Box>
                                            <Typography variant="body2" color="text.secondary">
                                                Overall completion
                                            </Typography>
                                            <Typography variant="h5" component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                                {text.headline}
                                            </Typography>
                                        </Box>
                                        <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                            {text.subline}
                                        </Typography>
                                    </Box>

                                    <LinearProgress
                                        variant="determinate"
                                        value={text.percent}
                                        aria-label={`Progress: ${text.percent}%`}
                                        sx={{ height: 8, borderRadius: 4, bgcolor: "action.hover" }}
                                    />

                                    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 1.5 }}>
                                        {stats.map((item) => (
                                            <Box
                                                key={item.label}
                                                sx={{ p: 1.5, borderRadius: 1.5, bgcolor: "background.default", border: 1, borderColor: "divider" }}
                                            >
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.5 }}>
                                                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: item.tone }} />
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                                        {item.label}
                                                    </Typography>
                                                </Box>
                                                <Typography variant="subtitle1" component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                                    {item.tasks} {item.tasks === 1 ? "task" : "tasks"}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                                    {item.points} pts
                                                </Typography>
                                            </Box>
                                        ))}
                                    </Box>

                                    {summary.unestimatedTasks > 0 && (
                                        <Alert severity="info">{unestimatedTasksText(summary.unestimatedTasks)}</Alert>
                                    )}
                                </Stack>
                            );
                        })()}
                    </Paper>

                    {/* Breakdowns: by type, by priority, by assignee */}
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" },
                            gap: 2,
                            ...reveal(1),
                        }}
                    >
                        <BreakdownCard
                            title="By type"
                            rows={(report.byType ?? []).map((row) => ({ ...row, key: row.type }))}
                            labelOf={(row) => typeLabel(row.type)}
                        />
                        <BreakdownCard
                            title="By priority"
                            rows={(report.byPriority ?? []).map((row) => ({ ...row, key: row.priority }))}
                            labelOf={(row) => priorityLabel(row.priority)}
                        />
                        <BreakdownCard
                            title="By assignee"
                            rows={(report.byAssignee ?? []).map((row) => ({ ...row, key: row.userId ?? "unassigned" }))}
                            labelOf={(row) => row.name}
                        />
                    </Box>

                    {/* Risks */}
                    <Box sx={reveal(2)}>
                        <Typography variant="subtitle1" component="h3" sx={{ mb: 1.25 }}>
                            Risks
                        </Typography>
                        <Box
                            sx={{
                                display: "grid",
                                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
                                gap: 2,
                            }}
                        >
                            <RiskCard
                                label="Overdue tasks"
                                count={report.risks?.overdueTasks ?? 0}
                                to={riskLinks.overdue}
                                Icon={ErrorOutlinedIcon}
                                tone="error.main"
                            />
                            <RiskCard
                                label="Blocked tasks"
                                count={report.risks?.blockedTasks ?? 0}
                                to={riskLinks.blocked}
                                Icon={BlockOutlinedIcon}
                                tone="warning.main"
                            />
                            <RiskCard
                                label="Schedule conflicts"
                                count={report.risks?.scheduleConflicts ?? 0}
                                to={riskLinks.conflicts}
                                Icon={EventBusyOutlinedIcon}
                                tone="error.main"
                            />
                        </Box>
                    </Box>

                    {/* Milestones */}
                    <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden", ...reveal(3) }}>
                        <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
                            <Typography variant="subtitle1" component="h3">
                                Milestones
                            </Typography>
                        </Box>
                        {(report.milestones ?? []).length === 0 ? (
                            <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                                No milestones in this project.
                            </Typography>
                        ) : (
                            <Stack divider={<Box sx={{ borderTop: 1, borderColor: "divider" }} />}>
                                {report.milestones.map((milestone) => {
                                    const status = milestoneStatusMeta(milestone.status);
                                    const percent = milestone.progress?.percent ?? 0;
                                    return (
                                        <Box key={milestone.id} sx={{ px: 2, py: 1.5 }}>
                                            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 0.75 }}>
                                                <Link
                                                    component={RouterLink}
                                                    to={milestonePath(workspace, project, milestone.id)}
                                                    underline="hover"
                                                    sx={{ fontWeight: 600, flexGrow: 1, minWidth: 0 }}
                                                >
                                                    {milestone.name}
                                                </Link>
                                                {milestone.targetDate && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        Target {formatDate(milestone.targetDate)}
                                                    </Typography>
                                                )}
                                                <ToneChip tag label={status.label} tone={status.tone} />
                                            </Box>
                                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={percent}
                                                    aria-label={`${milestone.name}: ${percent}%`}
                                                    sx={{ flexGrow: 1, height: 6, borderRadius: 3, bgcolor: "action.hover" }}
                                                />
                                                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                                                    {progressLabel(milestone.progress)} · {percent}%
                                                </Typography>
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        )}
                    </Paper>

                    {/* Trend */}
                    <Paper variant="outlined" elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2, ...reveal(4) }}>
                        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
                            <Typography variant="subtitle1" component="h3">
                                Weekly trend
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                                {formatDate(report.from)} – {formatDate(report.to)}
                            </Typography>
                        </Box>
                        <ProgressTrendChart trend={report.trend ?? []} />
                    </Paper>
                </Stack>
            )}
        </Stack>
    );
};

export default ProgressView;