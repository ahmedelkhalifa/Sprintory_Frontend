import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Link,
    Menu,
    MenuItem,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Tabs,
    Tooltip,
    Typography,
    useMediaQuery,
} from "@mui/material";
import ArrowDropDownRoundedIcon from "@mui/icons-material/ArrowDropDownRounded";
import BarChartRoundedIcon from "@mui/icons-material/BarChartRounded";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import TrendingDownRoundedIcon from "@mui/icons-material/TrendingDownRounded";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import UserAvatar from "../general/UserAvatar";
import ExportButton from "./ExportButton";
import { exportSprintReport } from "../../api/exportsApi";
import { getSprintReport } from "../../api/reportsApi";
import { listEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { errorMessage } from "../../utils/apiError";
import { projectTabPath } from "../../utils/project";
import { formatEstimate, taskPath } from "../../utils/task";
import { unestimatedTasksText } from "../../utils/progressReport";
import {
    SPRINT_REPORT_ERROR_MESSAGES,
    SPRINT_TASK_OUTCOMES,
    adjacentSprintIds,
    buildSprintSelectorOptions,
    defaultSprintReportId,
    goalAchievedMeta,
    sprintCompletion,
    sprintDateRange,
    sprintEndText,
    sprintOutcomeParts,
    sprintReportStatusMeta,
    sprintScopeText,
    sprintTaskTabs,
    sprintTaskTotals,
} from "../../utils/sprintReport";
import { hoverTransition, reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const HISTORY_PAGE_SIZE = 20;
const STATUS_ICONS = { ACTIVE: PlayArrowRoundedIcon, COMPLETED: CheckRoundedIcon, CANCELLED: BlockRoundedIcon };
const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
// the top row's small controls: 28px high, 6px corners
const CONTROL_SX = { height: 28, minHeight: 28, borderRadius: 2 };
// the picker's arrows; the theme colors outlined buttons with a three-class selector, so these use it too, and a
// disabled arrow (no newer sprint) fades
const ARROW_SX = {
    ...CONTROL_SX,
    minWidth: 28,
    width: 28,
    p: 0,
    flexShrink: 0,
    "&.MuiButton-outlined.MuiButton-colorInherit": { color: "text.secondary" },
    "&.MuiButton-outlined.MuiButton-colorInherit.Mui-disabled": { color: "text.disabled", bgcolor: "transparent" },
};

const avatarUser = (assignee) => ({ userId: assignee.id, firstName: assignee.name, lastName: "" });

// the colored dot before a legend entry or an outcome
const Dot = ({ tone, size = 6 }) => (
    <Box component="span" aria-hidden="true" sx={{ width: size, height: size, borderRadius: "50%", bgcolor: tone, flexShrink: 0 }} />
);

// Completed / Active / Cancelled: a soft pill in the state's color with its icon
const StatusPill = ({ status }) => {
    const meta = sprintReportStatusMeta(status);
    const Icon = STATUS_ICONS[status] ?? CheckRoundedIcon;
    return (
        <Box
            component="span"
            sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                height: 22,
                pl: 1.25,
                pr: 1.5,
                borderRadius: 999,
                bgcolor: `tint.${meta.tint}.background`,
                color: `tint.${meta.tint}.text`,
                typography: "caption",
                fontWeight: 500,
                whiteSpace: "nowrap",
            }}
        >
            <Icon aria-hidden="true" sx={{ fontSize: 14, color: meta.icon }} />
            {meta.label}
        </Box>
    );
};

// a link to another report as a soft colored button (Burndown blue, Velocity purple)
const ReportLink = ({ to, tint, icon, children }) => (
    <Button
        component={RouterLink}
        to={to}
        size="small"
        startIcon={icon}
        sx={{
            ...CONTROL_SX,
            px: 1.5,
            flex: { xs: "1 1 0", sm: "0 0 auto" },
            bgcolor: `tint.${tint}.background`,
            color: `tint.${tint}.text`,
            transition: hoverTransition("background-color"),
            "&:hover": { bgcolor: `tint.${tint}.hover` },
            "& .MuiButton-startIcon > svg": { fontSize: 16 },
        }}
    >
        {children}
    </Button>
);

// ‹ [name dates ▾] ›: the arrows step to the older / newer sprint, the box opens the list (newest first)
const SprintPicker = ({ options, sprintId, current, hasMore, loadingMore, onChange, onLoadMore }) => {
    const [anchor, setAnchor] = useState(null);
    const { older, newer } = adjacentSprintIds(options, sprintId);
    const dates = sprintDateRange(current?.startDate, current?.endDate);

    const goOlder = async () => {
        if (older) return onChange(older);
        // the next older sprint is on a page not loaded yet
        const page = await onLoadMore();
        const next = page?.content?.find((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED");
        if (next) onChange(String(next.id));
    };

    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, flex: { xs: "1 1 100%", sm: "0 1 auto" } }}>
            <Button
                variant="outlined"
                color="inherit"
                aria-label="Older sprint"
                disabled={!older && (!hasMore || loadingMore)}
                onClick={goOlder}
                sx={ARROW_SX}
            >
                <ChevronLeftRoundedIcon sx={{ fontSize: 16 }} />
            </Button>
            <Button
                variant="outlined"
                color="inherit"
                onClick={(event) => setAnchor(event.currentTarget)}
                aria-haspopup="listbox"
                aria-expanded={Boolean(anchor)}
                aria-label={`Sprint: ${current?.name ?? ""}${dates ? `, ${dates}` : ""}`}
                endIcon={<ArrowDropDownRoundedIcon sx={{ color: "text.secondary" }} />}
                sx={{
                    ...CONTROL_SX,
                    pl: 1.25,
                    pr: 0.75,
                    minWidth: 0,
                    flex: { xs: "1 1 auto", sm: "0 1 auto" },
                    justifyContent: "space-between",
                    "& .MuiButton-endIcon": { ml: 1 },
                }}
            >
                <Box component="span" sx={{ display: "flex", alignItems: "baseline", gap: 1.125, minWidth: 0 }}>
                    <Box component="span" sx={{ typography: "body1", fontWeight: 600, color: "text.primary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {current?.name ?? "Sprint"}
                    </Box>
                    {dates && (
                        <Box component="span" sx={{ typography: "body2", color: "text.secondary", whiteSpace: "nowrap" }}>
                            {dates}
                        </Box>
                    )}
                </Box>
            </Button>
            <Button
                variant="outlined"
                color="inherit"
                aria-label="Newer sprint"
                disabled={!newer}
                onClick={() => onChange(newer)}
                sx={ARROW_SX}
            >
                <ChevronRightRoundedIcon sx={{ fontSize: 16 }} />
            </Button>

            <Menu
                open={Boolean(anchor)}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                slotProps={{ paper: { sx: { mt: 0.5, minWidth: 260, maxHeight: 380 } }, list: { role: "listbox", "aria-label": "Sprints" } }}
            >
                {options.map((option) => {
                    const meta = sprintReportStatusMeta(option.status);
                    return (
                        <MenuItem
                            key={option.value}
                            role="option"
                            selected={option.value === String(sprintId)}
                            aria-selected={option.value === String(sprintId)}
                            onClick={() => {
                                setAnchor(null);
                                onChange(option.value);
                            }}
                            sx={{ display: "block", py: 1 }}
                        >
                            <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                                <Typography variant="body1" sx={{ fontWeight: 500 }} noWrap>
                                    {option.name}
                                </Typography>
                                {option.status !== "COMPLETED" && (
                                    <Typography variant="caption" sx={{ color: `tint.${meta.tint}.text`, fontWeight: 500 }}>
                                        {meta.label}
                                    </Typography>
                                )}
                            </Box>
                            <Typography variant="body2" color="text.secondary">
                                {sprintDateRange(option.startDate, option.endDate) || "No dates"}
                            </Typography>
                        </MenuItem>
                    );
                })}
                {hasMore && (
                    <MenuItem
                        disabled={loadingMore}
                        onClick={(event) => {
                            event.preventDefault();
                            onLoadMore();
                        }}
                        sx={{ color: "navActive.text", justifyContent: "center" }}
                    >
                        {loadingMore ? "Loading older sprints..." : "Load older sprints"}
                    </MenuItem>
                )}
            </Menu>
        </Box>
    );
};

// left column: the goal, then how it went (completed sprints) or why the sprint was cancelled
const GoalBlock = ({ sprint }) => {
    const outcome = sprint.status === "COMPLETED" && sprint.goalAchieved ? goalAchievedMeta(sprint.goalAchieved) : null;
    const cancelled = sprint.status === "CANCELLED";
    const note = cancelled ? sprint.cancelReason : sprint.goalNote;

    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption" component="p" color="text.secondary">
                Sprint goal
            </Typography>
            <Typography
                component="p"
                sx={{ mt: 0.5, fontSize: 18, fontWeight: 500, lineHeight: 1.35, overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}
            >
                {sprint.goal || "No goal was set."}
            </Typography>
            {(outcome || cancelled) && (
                <Box sx={{ mt: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Dot tone={outcome ? outcome.dot : "error.main"} />
                        <Typography variant="body1" sx={{ fontWeight: 500, color: outcome ? outcome.text : "tint.danger.text" }}>
                            {outcome ? outcome.label : "Cancelled"}
                        </Typography>
                    </Box>
                    {note && (
                        <Typography variant="body1" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                            {note}
                        </Typography>
                    )}
                </Box>
            )}
        </Box>
    );
};

// right column: the share of the planned work done, the done / carried-over bar with its legend, scope changes
const OutcomeBlock = ({ report }) => {
    const completion = sprintCompletion(report);
    const parts = sprintOutcomeParts(report);
    const shown = parts.filter((part) => part.value > 0);
    const scope = sprintScopeText(report);

    return (
        <Box sx={{ minWidth: 0 }}>
            {/* beside the goal, the big number's top lines up with "Sprint goal" */}
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.5, mt: { md: "-4px" } }}>
                <Typography variant="h1" component="p" sx={{ ...NUMBER_SX, lineHeight: 1 }}>
                    {completion.percent}
                </Typography>
                <Typography variant="body1">{completion.text}</Typography>
            </Box>
            {completion.detail && (
                <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
                    {completion.detail}
                </Typography>
            )}

            {parts.length > 0 && (
                <>
                    <Box
                        role="img"
                        aria-label={parts.map((part) => `${part.label}: ${part.detail}`).join(", ")}
                        sx={{ mt: "14px", display: "flex", gap: "3px", height: 8, borderRadius: 999, overflow: "hidden", bgcolor: shown.length ? "transparent" : "tint.neutral.background" }}
                    >
                        {shown.map((part) => (
                            <Tooltip key={part.key} title={`${part.label}: ${part.detail}`} followCursor>
                                <Box sx={{ flex: `${part.value} 1 0`, minWidth: 6, bgcolor: part.tone }} />
                            </Tooltip>
                        ))}
                    </Box>
                    <Box component="ul" sx={{ m: 0, p: 0, mt: 1.25, listStyle: "none", display: "flex", flexWrap: "wrap", columnGap: 4.5, rowGap: 1.5 }}>
                        {parts.map((part) => (
                            <li key={part.key}>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <Dot tone={part.tone} />
                                    <Typography variant="body1" sx={{ lineHeight: "18px" }}>
                                        {part.label}
                                    </Typography>
                                </Box>
                                <Typography variant="body2" color="text.secondary" sx={{ pl: "14px" }}>
                                    {part.detail}
                                </Typography>
                            </li>
                        ))}
                    </Box>
                </>
            )}

            {scope && (
                <Typography variant="body1" color="text.secondary" sx={{ mt: 1.5 }}>
                    {scope}
                </Typography>
            )}
            {report.unestimatedTasks > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {unestimatedTasksText(report.unestimatedTasks)}
                </Typography>
            )}
        </Box>
    );
};

// the pieces of one task row, shared by the table and the phone list
const TaskKey = ({ row, workspace, project }) =>
    row.deleted ? (
        <Box component="span" sx={{ color: "text.secondary", ...NUMBER_SX }}>
            {row.key}
        </Box>
    ) : (
        <Link component={RouterLink} to={taskPath(workspace, project, row.taskId)} underline="hover" sx={NUMBER_SX}>
            {row.key}
        </Link>
    );

// the title turns blue while its row is hovered (`.sprint-task-title`, see TASK_ROW_SX)
const TaskTitle = ({ row, workspace, project }) => (
    <Box component="span" sx={{ overflowWrap: "anywhere" }}>
        {row.deleted ? (
            <>
                <Box component="span" sx={{ color: "text.secondary" }}>
                    {row.title}
                </Box>
                {/* beside the title, where there's room; the key column is too narrow for it */}
                <Box component="span" sx={{ ml: 1, display: "inline-flex", verticalAlign: "middle" }}>
                    <ToneChip tag label="Deleted" />
                </Box>
            </>
        ) : (
            <Link
                component={RouterLink}
                to={taskPath(workspace, project, row.taskId)}
                underline="none"
                className="sprint-task-title"
                tabIndex={-1}
                sx={{ color: "text.primary", transition: hoverTransition("color") }}
            >
                {row.title}
            </Link>
        )}
        {row.added && (
            <Box component="span" sx={{ ml: 1, typography: "caption", color: "text.secondary", whiteSpace: "nowrap" }}>
                Added after start
            </Box>
        )}
    </Box>
);

const TaskOutcome = ({ outcome }) => {
    const meta = SPRINT_TASK_OUTCOMES[outcome];
    if (!meta) return null;
    return (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, whiteSpace: "nowrap", verticalAlign: "middle" }}>
            <Dot tone={meta.tone} />
            {meta.label}
        </Box>
    );
};

const TaskAssignee = ({ assignee }) =>
    assignee ? (
        <Box
            component="span"
            sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0, maxWidth: "100%", color: "text.secondary", verticalAlign: "middle" }}
        >
            <UserAvatar user={avatarUser(assignee)} size={20} />
            <Box component="span" title={assignee.name} sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {assignee.name}
            </Box>
        </Box>
    ) : (
        <Box component="span" sx={{ color: "text.disabled" }}>
            Unassigned
        </Box>
    );

// the points in a small gray pill; nothing to show without an estimate
const PointsPill = ({ points }) =>
    points == null ? (
        <Box component="span" sx={{ color: "text.disabled" }}>
            –
        </Box>
    ) : (
        <Box
            component="span"
            sx={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 26,
                height: 20,
                px: 0.875,
                borderRadius: 999,
                bgcolor: "tint.neutral.background",
                typography: "body2",
                fontWeight: 600,
                color: "text.primary",
                verticalAlign: "middle",
                ...NUMBER_SX,
            }}
        >
            {formatEstimate(points)}
        </Box>
    );

// a row: a soft gray under the pointer with round ends, and its title in blue
const TASK_ROW_SX = {
    transition: hoverTransition("background-color"),
    "&:hover": { bgcolor: "tint.neutral.hover" },
    "&:hover .sprint-task-title": { color: "primary.main" },
};

// the task lists as tabs (All, Done, Carried over / Not done yet, Removed, Added after start) over one table; on
// phones each task is three short lines instead of a row
const SprintTasks = ({ report, workspace, project }) => {
    const tabs = sprintTaskTabs(report);
    const [tabId, setTabId] = useState("all");
    const tab = tabs.find((item) => item.id === tabId) ?? tabs[0];
    const totals = sprintTaskTotals(tab.items);
    const phone = useMediaQuery((theme) => theme.breakpoints.down("sm"));

    return (
        <Box sx={{ mt: { xs: 4, sm: "30px" }, ...reveal(2) }}>
            <Tabs
                value={tab.id}
                onChange={(_, value) => setTabId(value)}
                variant="scrollable"
                scrollButtons={false}
                aria-label="Sprint tasks"
                sx={{
                    minHeight: 38,
                    // the hairline is drawn inside the tabs, so the selected tab's underline sits on it, not above it
                    boxShadow: (theme) => `inset 0 -1px 0 ${theme.palette.divider}`,
                    "& .MuiTabs-indicator": { height: 2 },
                    "& .MuiTabs-list, & .MuiTabs-flexContainer": { gap: 3 },
                }}
            >
                {tabs.map((item) => (
                    <Tab
                        key={item.id}
                        value={item.id}
                        disableRipple
                        label={
                            <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.625 }}>
                                {item.label}
                                <Box component="span" sx={{ typography: "caption", ...NUMBER_SX }}>
                                    {item.items.length}
                                </Box>
                            </Box>
                        }
                        sx={{
                            minWidth: 0,
                            minHeight: 38,
                            px: 0,
                            py: 0,
                            fontWeight: 400,
                            color: item.items.length ? "text.secondary" : "text.disabled",
                            "&.Mui-selected": { color: "primary.main" },
                        }}
                    />
                ))}
            </Tabs>

            {tab.items.length === 0 ? (
                <Typography variant="body1" color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
                    No tasks in this group.
                </Typography>
            ) : phone ? (
                <Box component="ul" aria-label={`${tab.label} tasks`} sx={{ m: 0, p: 0, mt: 1, listStyle: "none" }}>
                    {tab.items.map((row) => (
                        <Box component="li" key={row.taskId} sx={{ ...TASK_ROW_SX, px: 1.5, py: 1.25, borderRadius: 2 }}>
                            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
                                <Typography variant="body1" component="span">
                                    <TaskKey row={row} workspace={workspace} project={project} />
                                </Typography>
                                <PointsPill points={row.points} />
                            </Box>
                            <Typography variant="body1" sx={{ mt: 0.25 }}>
                                <TaskTitle row={row} workspace={workspace} project={project} />
                            </Typography>
                            <Box sx={{ mt: 0.75, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5, typography: "body2", minWidth: 0 }}>
                                <TaskOutcome outcome={row.outcome} />
                                <TaskAssignee assignee={row.assignee} />
                            </Box>
                        </Box>
                    ))}
                </Box>
            ) : (
                <Table
                    aria-label={`${tab.label} tasks`}
                    sx={{
                        tableLayout: "fixed",
                        borderCollapse: "separate",
                        borderSpacing: 0,
                        "& .MuiTableCell-root": { borderBottom: 0, typography: "body1" },
                        "& .MuiTableCell-head": { typography: "caption", py: 1, color: "text.secondary" },
                        // 40px rows whatever sits in them (avatar, dot, points pill)
                        "& .MuiTableCell-body": { height: 40, py: 0 },
                        "& .MuiTableBody-root .MuiTableCell-root:first-of-type": { borderTopLeftRadius: 6, borderBottomLeftRadius: 6 },
                        "& .MuiTableBody-root .MuiTableCell-root:last-of-type": { borderTopRightRadius: 6, borderBottomRightRadius: 6 },
                    }}
                >
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ width: "11%" }}>Key</TableCell>
                            <TableCell>Title</TableCell>
                            <TableCell sx={{ width: "15%" }}>Assignee</TableCell>
                            <TableCell sx={{ width: "15%" }}>Outcome</TableCell>
                            <TableCell align="right" sx={{ width: 96 }}>
                                Points
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {tab.items.map((row) => (
                            <TableRow key={row.taskId} sx={TASK_ROW_SX}>
                                <TableCell>
                                    <TaskKey row={row} workspace={workspace} project={project} />
                                </TableCell>
                                <TableCell>
                                    <TaskTitle row={row} workspace={workspace} project={project} />
                                </TableCell>
                                <TableCell>
                                    <TaskAssignee assignee={row.assignee} />
                                </TableCell>
                                <TableCell>
                                    <TaskOutcome outcome={row.outcome} />
                                </TableCell>
                                <TableCell align="right">
                                    <PointsPill points={row.points} />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}

            {tab.items.length > 0 && (
                <Box sx={{ mt: "10px", px: 1.5, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2 }}>
                    <Typography variant="body1" color="text.secondary">
                        {totals.count}
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                        Total{" "}
                        <Box component="span" sx={{ ml: 0.75, fontWeight: 600, color: "text.primary", ...NUMBER_SX }}>
                            {totals.points}
                        </Box>
                    </Typography>
                </Box>
            )}
        </Box>
    );
};

// Reports → Sprint (Scrum only, R22, PMP-55, backend reports-docs.md §5).
// Selector lists active and ended sprints (newest first, never PLANNED), defaulting to the last ended sprint.
// Flat on the page like the design: the picker and report links, the sprint's name and state, the goal beside the
// share of work done, then the task lists as tabs.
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
            <Typography color="text.secondary" sx={{ py: 6, textAlign: "center" }}>
                No sprint has started yet.
            </Typography>
        );
    }

    const selectorOptions = buildSprintSelectorOptions(sprintsState.data.current, endedSprints, report?.sprint);
    const currentOption = selectorOptions.find((option) => option.value === String(sprintId)) ?? report?.sprint ?? null;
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

        const { sprint } = report;
        const dates = sprintDateRange(sprint.startDate, sprint.endDate);
        const endText = sprintEndText(sprint, report.today);

        return (
            <Box key={sprint.id} sx={{ opacity: reportState.loading ? 0.65 : 1 }}>
                <Box sx={reveal(0)}>
                    <Typography variant="h4" component="h2" sx={{ mt: { xs: 3, sm: 3.5 }, fontSize: 22, overflowWrap: "anywhere" }}>
                        {sprint.name}
                    </Typography>
                    {/* the state, the dates and how it ended; on phones the last part takes its own line */}
                    <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.75 }}>
                        <StatusPill status={sprint.status} />
                        {dates && <Typography variant="body1">{dates}</Typography>}
                        {endText && (
                            <Typography
                                variant="body1"
                                color="text.secondary"
                                sx={{ display: "flex", alignItems: "center", gap: 1.5, flexBasis: { xs: "100%", sm: "auto" } }}
                            >
                                <Box component="span" aria-hidden="true" sx={{ display: { xs: "none", sm: "inline" }, color: "text.disabled" }}>
                                    ·
                                </Box>
                                {endText}
                            </Typography>
                        )}
                    </Box>
                    {report.live && (
                        <Alert severity="info" sx={{ mt: 2 }}>
                            In progress, numbers may change
                        </Alert>
                    )}
                </Box>

                <Box
                    sx={{
                        mt: { xs: 3.5, sm: "35px" },
                        display: "grid",
                        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
                        columnGap: 9,
                        rowGap: 3.5,
                        alignItems: "start",
                        ...reveal(1),
                    }}
                >
                    <GoalBlock sprint={sprint} />
                    <OutcomeBlock report={report} />
                </Box>

                <SprintTasks report={report} workspace={workspace} project={project} />
            </Box>
        );
    };

    return (
        <Box>
            {/* the sprint picker on the left, the links to the same sprint's other reports on the right; on phones
                each takes the whole row */}
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
                <SprintPicker
                    options={selectorOptions}
                    sprintId={sprintId}
                    current={currentOption}
                    hasMore={hasMoreHistory}
                    loadingMore={loadingMore}
                    onChange={changeSprint}
                    onLoadMore={handleLoadMoreHistory}
                />
                <Box sx={{ display: "flex", gap: 1, flex: { xs: "1 1 100%", sm: "0 0 auto" } }}>
                    <ReportLink to={`${reportsBase}/burndown?sprint=${sprintId}`} tint="info" icon={<TrendingDownRoundedIcon />}>
                        Burndown
                    </ReportLink>
                    <ReportLink to={`${reportsBase}/velocity`} tint="discovery" icon={<BarChartRoundedIcon />}>
                        Velocity
                    </ReportLink>
                    {/* the sprint on screen; a planned sprint has no report, so nothing to export */}
                    <ExportButton
                        onExport={(format) => exportSprintReport(project, { id: sprintId }, format)}
                        disabled={!report}
                        sx={CONTROL_SX}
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
