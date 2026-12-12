import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Collapse,
    IconButton,
    Link,
    MenuItem,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import UserAvatar from "../general/UserAvatar";
import { getSprintReport } from "../../api/reportsApi";
import ExportButton from "./ExportButton";
import { exportSprintReport } from "../../api/exportsApi";
import { listEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { errorMessage } from "../../utils/apiError";
import { formatDate } from "../../utils/format";
import { projectTabPath } from "../../utils/project";
import { formatEstimate, taskPath } from "../../utils/task";
import { unestimatedTasksText } from "../../utils/progressReport";
import {
    SPRINT_REPORT_ERROR_MESSAGES,
    buildSprintSelectorOptions,
    defaultSprintReportId,
    goalAchievedMeta,
    sprintMetricRows,
    sprintReportStatusMeta,
} from "../../utils/sprintReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const HISTORY_PAGE_SIZE = 20;

const avatarUser = (assignee) => ({ userId: assignee.id, firstName: assignee.name, lastName: "" });

// Collapsible group of sprint tasks (completed, carried over / not done yet, removed, added after start)
const SprintTaskGroup = ({ title, items = [], workspace, project, defaultOpen = true }) => {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden" }}>
            <Box
                onClick={() => setOpen((prev) => !prev)}
                sx={{
                    px: 2,
                    py: 1.25,
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    cursor: "pointer",
                    bgcolor: "background.default",
                    "&:hover": { bgcolor: "action.hover" },
                }}
            >
                <Typography variant="subtitle1" component="h3" sx={{ flexGrow: 1 }}>
                    {title}
                </Typography>
                <ToneChip tag label={String(items.length)} />
                <IconButton
                    size="small"
                    aria-expanded={open}
                    aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        setOpen((prev) => !prev);
                    }}
                >
                    {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                </IconButton>
            </Box>

            <Collapse in={open}>
                {items.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: "divider" }}>
                        No tasks in this group.
                    </Typography>
                ) : (
                    <TableContainer sx={{ borderTop: 1, borderColor: "divider" }}>
                        <Table size="small" aria-label={title}>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ width: 120 }}>Key</TableCell>
                                    <TableCell>Title</TableCell>
                                    <TableCell align="right" sx={{ width: 90 }}>
                                        Points
                                    </TableCell>
                                    <TableCell sx={{ width: 200 }}>Assignee</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {items.map((item) => (
                                    <TableRow key={`${item.taskId}-${item.key}`} sx={{ "&:last-child > *": { borderBottom: 0 } }}>
                                        <TableCell sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                            {item.deleted ? (
                                                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: "text.secondary" }}>
                                                    {item.key}
                                                    <ToneChip tag label="Deleted" />
                                                </Box>
                                            ) : (
                                                <Link component={RouterLink} to={taskPath(workspace, project, item.taskId)} underline="hover">
                                                    {item.key}
                                                </Link>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ overflowWrap: "anywhere" }}>{item.title}</TableCell>
                                        <TableCell align="right" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                            {item.points == null ? "–" : `${formatEstimate(item.points)} pts`}
                                        </TableCell>
                                        <TableCell>
                                            {item.assignee ? (
                                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                                                    <UserAvatar user={avatarUser(item.assignee)} size={24} />
                                                    <Typography variant="body2" noWrap>
                                                        {item.assignee.name}
                                                    </Typography>
                                                </Box>
                                            ) : (
                                                <Typography variant="body2" color="text.secondary">
                                                    Unassigned
                                                </Typography>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                )}
            </Collapse>
        </Paper>
    );
};

// Reports → Sprint (Scrum only, R22, PMP-55, backend reports-docs.md §5).
// Selector lists active and ended sprints (newest first, never PLANNED), defaulting to the last ended sprint.
const SprintView = ({ workspace, project, projectId }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [extraHistory, setExtraHistory] = useState({ data: null, pages: [], error: "" });
    const [loadingMore, setLoadingMore] = useState(false);

    const sprintsState = useAsync(
        async (signal) => {
            const [current, firstEndedPage] = await Promise.all([
                listSprints(projectId, signal),
                listEndedSprints(projectId, { page: 0, size: HISTORY_PAGE_SIZE }, signal),
            ]);
            return { current, firstEndedPage };
        },
        [projectId],
        { fallback: "Couldn't load the sprints. Please try again." },
    );

    const extraPages = extraHistory.data === sprintsState.data ? extraHistory.pages : [];
    const loadMoreError = extraHistory.data === sprintsState.data ? extraHistory.error : "";
    // Drop paginated extras whenever page 0 reloads (e.g. when returning to the tab)

    const firstPage = sprintsState.data?.firstEndedPage;
    const endedSprints = [
        ...(firstPage?.content ?? []),
        ...extraPages.flatMap((page) => page.content),
    ];
    const lastLoadedPage = extraPages.at(-1) ?? firstPage;
    // the backend's PageResponse has no `last`, so compare with totalPages
    const hasMoreHistory = Boolean(lastLoadedPage && lastLoadedPage.page + 1 < lastLoadedPage.totalPages);

    const linkedId = searchParams.get("sprintId");
    const defaultId = sprintsState.data ? defaultSprintReportId(sprintsState.data.current, endedSprints) : null;
    const sprintId = linkedId ?? defaultId;

    const reportState = useAsync(
        (signal) => getSprintReport(sprintId, signal),
        [sprintId],
        {
            enabled: Boolean(sprintId),
            fallback: "Couldn't load the sprint report. Please try again.",
            messages: SPRINT_REPORT_ERROR_MESSAGES,
        },
    );
    const report = useKeptData(reportState, String(sprintId ?? ""));

    useReloadOnFocus(sprintsState.reload, reportState.reload);

    // If a linked ?sprintId= no longer exists, drop it from the URL so the default sprint takes over
    const linkedMissing = Boolean(linkedId) && reportState.errorCode === "RESOURCE_NOT_FOUND";
    useEffect(() => {
        if (!linkedMissing) return;
        setSearchParams(
            (params) => {
                params.delete("sprintId");
                return params;
            },
            { replace: true },
        );
    }, [linkedMissing, setSearchParams]);

    const handleLoadMoreHistory = async () => {
        if (!lastLoadedPage || loadingMore) return;
        const currentData = sprintsState.data;
        setLoadingMore(true);
        setExtraHistory((prev) => ({
            data: currentData,
            pages: prev.data === currentData ? prev.pages : [],
            error: "",
        }));
        try {
            const next = await listEndedSprints(projectId, {
                page: lastLoadedPage.page + 1,
                size: HISTORY_PAGE_SIZE,
            });
            setExtraHistory((prev) => ({
                data: currentData,
                pages: [...(prev.data === currentData ? prev.pages : []), next],
                error: "",
            }));
        } catch (err) {
            setExtraHistory((prev) => ({
                data: currentData,
                pages: prev.data === currentData ? prev.pages : [],
                error: errorMessage(err, "Couldn't load older sprints. Please try again."),
            }));
        } finally {
            setLoadingMore(false);
        }
    };

    const changeSprint = (value) => {
        if (!value || value === "__load_more__") return;
        setSearchParams((params) => {
            params.set("sprintId", value);
            return params;
        });
    };

    if (!sprintsState.data) {
        return <LoadState loading={!sprintsState.error} error={sprintsState.error} onRetry={sprintsState.reload} rows={6} />;
    }

    if (!sprintId) {
        return (
            <Paper variant="outlined" elevation={0} sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                <Typography color="text.secondary">No sprint has started yet.</Typography>
            </Paper>
        );
    }

    const selectorOptions = buildSprintSelectorOptions(
        sprintsState.data.current,
        endedSprints,
        report?.sprint,
    );
    const reportsBase = projectTabPath(workspace, project, "reports");

    const renderReportBody = () => {
        if (reportState.errorCode === "CONFLICT") {
            return <Alert severity="info">Sprint has not started.</Alert>;
        }
        if (!report) {
            return <LoadState loading={!reportState.error} error={reportState.error} onRetry={reportState.reload} rows={6} />;
        }

        const { sprint } = report;
        const status = sprintReportStatusMeta(sprint.status);
        const goalOutcome = sprint.goalAchieved ? goalAchievedMeta(sprint.goalAchieved) : null;
        const metricRows = sprintMetricRows(report);

        return (
            <Stack spacing={2.5} sx={{ opacity: reportState.loading ? 0.65 : 1 }}>
                {report.live && (
                    <Alert severity="info">In progress, numbers may change</Alert>
                )}

                {/* Header: name, dates, status, goal outcome / cancellation reason, links to Burndown & Velocity */}
                <Paper variant="outlined" elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2, ...reveal(0) }}>
                    <Stack spacing={1.5}>
                        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.25 }}>
                            <Typography variant="h6" component="h3">
                                {sprint.name}
                            </Typography>
                            <ToneChip tag label={status.label} tone={status.tone} />
                            {(sprint.startDate || sprint.endDate) && (
                                <Typography variant="body2" color="text.secondary">
                                    {sprint.startDate ? formatDate(sprint.startDate) : "—"} –{" "}
                                    {sprint.endDate ? formatDate(sprint.endDate) : "—"}
                                    {sprint.endedOn ? ` · Ended ${formatDate(sprint.endedOn)}` : ""}
                                </Typography>
                            )}
                            <Box sx={{ flexGrow: 1 }} />
                            <Stack direction="row" spacing={1}>
                                <Button
                                    component={RouterLink}
                                    to={`${reportsBase}/burndown?sprint=${sprint.id}`}
                                    size="small"
                                    variant="outlined"
                                    startIcon={<ShowChartOutlinedIcon />}
                                >
                                    View burndown
                                </Button>
                                <Button
                                    component={RouterLink}
                                    to={`${reportsBase}/velocity`}
                                    size="small"
                                    variant="outlined"
                                    startIcon={<BarChartOutlinedIcon />}
                                >
                                    View velocity
                                </Button>
                            </Stack>
                        </Box>

                        {sprint.goal && (
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                    Sprint goal
                                </Typography>
                                <Typography variant="body2">{sprint.goal}</Typography>
                            </Box>
                        )}

                        {sprint.status === "COMPLETED" && goalOutcome && (
                            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                                <Typography variant="body2" color="text.secondary">
                                    Goal achieved:
                                </Typography>
                                <ToneChip tag label={goalOutcome.label} tone={goalOutcome.tone} />
                                {sprint.goalNote && (
                                    <Typography variant="body2" color="text.secondary">
                                        — {sprint.goalNote}
                                    </Typography>
                                )}
                            </Box>
                        )}

                        {sprint.status === "CANCELLED" && (
                            <Alert severity="warning">
                                Cancelled{sprint.cancelReason ? `: ${sprint.cancelReason}` : "."}
                            </Alert>
                        )}
                    </Stack>
                </Paper>

                {/* Numbers table: Points and Tasks */}
                <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden", ...reveal(1) }}>
                    <TableContainer>
                        <Table size="small" aria-label="Sprint metrics">
                            <TableHead>
                                <TableRow>
                                    <TableCell>Metric</TableCell>
                                    <TableCell align="right">Story points</TableCell>
                                    <TableCell align="right">Tasks</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {metricRows.map((row) => (
                                    <TableRow
                                        key={row.key}
                                        sx={{
                                            "&:last-child > *": { borderBottom: 0 },
                                            ...(row.key === "completionPercent" && { bgcolor: "background.default" }),
                                        }}
                                    >
                                        <TableCell>{row.label}</TableCell>
                                        <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                            {row.points}
                                        </TableCell>
                                        <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                            {row.tasks}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>

                {report.unestimatedTasks > 0 && (
                    <Alert severity="info">{unestimatedTasksText(report.unestimatedTasks)}</Alert>
                )}

                {/* Collapsible task lists grouped by outcome (AC 22) */}
                <Stack spacing={1.5} sx={reveal(2)}>
                    <SprintTaskGroup
                        title="Completed"
                        items={report.tasks?.completed ?? []}
                        workspace={workspace}
                        project={project}
                    />
                    {report.live ? (
                        <SprintTaskGroup
                            title="Not done yet"
                            items={report.tasks?.notDone ?? []}
                            workspace={workspace}
                            project={project}
                        />
                    ) : (
                        <SprintTaskGroup
                            title="Carried over"
                            items={report.tasks?.carriedOver ?? []}
                            workspace={workspace}
                            project={project}
                        />
                    )}
                    <SprintTaskGroup
                        title="Removed"
                        items={report.tasks?.removed ?? []}
                        workspace={workspace}
                        project={project}
                        defaultOpen={false}
                    />
                    <SprintTaskGroup
                        title="Added after start"
                        items={report.tasks?.addedAfterStart ?? []}
                        workspace={workspace}
                        project={project}
                        defaultOpen={false}
                    />
                </Stack>
            </Stack>
        );
    };

    return (
        <Stack spacing={2.5}>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
                <TextField
                    select
                    size="small"
                    label="Sprint"
                    value={selectorOptions.some((option) => option.value === sprintId) ? sprintId : ""}
                    onChange={(e) => changeSprint(e.target.value)}
                    sx={{ minWidth: { xs: "100%", sm: 260 } }}
                >
                    {selectorOptions.map((option) => (
                        <MenuItem key={option.value} value={option.value}>
                            {option.label}
                        </MenuItem>
                    ))}
                    {hasMoreHistory && (
                        <MenuItem
                            value="__load_more__"
                            disabled={loadingMore}
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleLoadMoreHistory();
                            }}
                            sx={{ color: "navActive.text", justifyContent: "center" }}
                        >
                            {loadingMore ? "Loading older sprints..." : "Load older sprints"}
                        </MenuItem>
                    )}
                </TextField>
                {/* the sprint on screen; a planned sprint has no report, so nothing to export */}
                <ExportButton
                    onExport={(format) => exportSprintReport(project, { id: sprintId }, format)}
                    disabled={!sprintId || !report}
                    sx={{ ml: "auto" }}
                />
            </Box>

            {loadMoreError && (
                <Alert
                    severity="error"
                    action={
                        <Button color="inherit" size="small" onClick={handleLoadMoreHistory} disabled={loadingMore}>
                            Try again
                        </Button>
                    }
                >
                    {loadMoreError}
                </Alert>
            )}

            {renderReportBody()}
        </Stack>
    );
};

export default SprintView;