import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import SprintState from "../tasks/SprintState";
import ExportButton from "./ExportButton";
import SprintOutcome from "./SprintOutcome";
import SprintPicker from "./SprintPicker";
import SprintTasks from "./SprintTasks";
import { exportSprintReport } from "../../api/exportsApi";
import { getSprintReport } from "../../api/reportsApi";
import { listEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { errorMessage } from "../../utils/apiError";
import { projectTabPath } from "../../utils/project";
import {
    SPRINT_REPORT_ERROR_MESSAGES,
    buildSprintSelectorOptions,
    defaultSprintReportId,
    sprintDateRange,
    sprintEndText,
} from "../../utils/sprintReport";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const HISTORY_PAGE_SIZE = 20;

// under the title: the state, the dates and how it ended or how long is left; a running sprint's numbers still move
const SprintFacts = ({ sprint, today, live }) => {
    const facts = [
        sprintDateRange(sprint.startDate, sprint.endDate),
        sprintEndText(sprint, today),
        live && "numbers can still change",
    ].filter(Boolean);
    return (
        <Box sx={{ mt: 0.5, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.25 }}>
            <SprintState status={sprint.status} />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {facts.join(" · ")}
            </Typography>
        </Box>
    );
};

// Reports → Sprint (Scrum only, R22, PMP-55, backend reports-docs.md §5).
// Selector lists active and ended sprints (newest first, never PLANNED), defaulting to the last ended sprint.
// The sprint's name is the picker, with its state and dates under it and the links to its other reports on the right;
// then the goal beside the share of work done in one panel, and the task lists as tabs right on the page.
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

    // Drop paginated extras whenever page 0 reloads (e.g. when returning to the tab)
    const extraPages = extraHistory.data === sprintsState.data ? extraHistory.pages : [];
    const loadMoreError = extraHistory.data === sprintsState.data ? extraHistory.error : "";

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

    // loads the next page of ended sprints and returns it (null when it failed or nothing is left)
    const handleLoadMoreHistory = async () => {
        if (!lastLoadedPage || loadingMore) return null;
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
            return next;
        } catch (err) {
            setExtraHistory((prev) => ({
                data: currentData,
                pages: prev.data === currentData ? prev.pages : [],
                error: errorMessage(err, "Couldn't load older sprints. Please try again."),
            }));
            return null;
        } finally {
            setLoadingMore(false);
        }
    };

    const changeSprint = (value) => {
        if (!value) return;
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
            <Typography sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
                No sprint has started yet.
            </Typography>
        );
    }

    const selectorOptions = buildSprintSelectorOptions(sprintsState.data.current, endedSprints, report?.sprint);
    const current = selectorOptions.find((option) => option.value === String(sprintId)) ?? report?.sprint;
    const reportsBase = projectTabPath(workspace, project, "reports");

    const renderReportBody = () => {
        if (reportState.errorCode === "CONFLICT") {
            return <Alert severity="info" sx={{ mt: 3 }}>Sprint has not started.</Alert>;
        }
        if (!report) {
            return (
                <Box sx={{ mt: 3 }}>
                    <LoadState loading={!reportState.error} error={reportState.error} onRetry={reportState.reload} rows={6} />
                </Box>
            );
        }

        return (
            <Box key={report.sprint.id} sx={{ mt: 2.5, opacity: reportState.loading ? 0.65 : 1 }}>
                <SprintOutcome report={report} sx={reveal(0)} />
                <SprintTasks report={report} workspace={workspace} project={project} sx={{ mt: 3, ...reveal(1) }} />
            </Box>
        );
    };

    return (
        <Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
                <Box sx={{ minWidth: 0, flex: { xs: "1 1 100%", sm: "1 1 0" } }}>
                    <SprintPicker
                        options={selectorOptions}
                        sprintId={sprintId}
                        name={current?.name ?? "Sprint"}
                        hasMore={hasMoreHistory}
                        loadingMore={loadingMore}
                        onChange={changeSprint}
                        onLoadMore={handleLoadMoreHistory}
                    />
                    {report && <SprintFacts sprint={report.sprint} today={report.today} live={report.live} />}
                </Box>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                    <Button
                        component={RouterLink}
                        to={`${reportsBase}/burndown?sprint=${sprintId}`}
                        variant="outlined"
                        color="inherit"
                    >
                        Burndown
                    </Button>
                    <Button component={RouterLink} to={`${reportsBase}/velocity`} variant="outlined" color="inherit">
                        Velocity
                    </Button>
                    {/* the sprint on screen; a planned sprint has no report, so nothing to export */}
                    <ExportButton
                        onExport={(format) => exportSprintReport(project, { id: sprintId }, format)}
                        disabled={!report}
                    />
                </Box>
            </Box>

            {loadMoreError && (
                <Alert
                    severity="error"
                    sx={{ mt: 2 }}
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
        </Box>
    );
};

export default SprintView;
