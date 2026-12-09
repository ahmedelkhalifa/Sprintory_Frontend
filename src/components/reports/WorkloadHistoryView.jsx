import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import UserAvatar from "../general/UserAvatar";
import WorkloadLevelIcon from "../workload/WorkloadLevelIcon";
import { getWorkloadHistoryReport } from "../../api/reportsApi";
import ExportButton from "./ExportButton";
import { exportProjectReport } from "../../api/exportsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { allocationPeriod } from "../../utils/allocation";
import {
    isCurrentBucket,
    isWorkloadAlert,
    peakDayText,
    workloadColumnLabel,
    workloadLevel,
    workloadPath,
    workloadSplit,
} from "../../utils/workload";
import {
    WORKLOAD_HISTORY_ERROR_MESSAGES,
    formatHighestWeek,
    overallocatedTeamText,
    presetWorkloadHistoryRange,
    sundayOfWeek,
    validateWorkloadHistoryRange,
    workloadHistoryParams,
} from "../../utils/workloadHistory";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

const NAME_WIDTH = 230;
const SUMMARY_WIDTH = 112;
const WEEK_WIDTH = 96;

const STICKY_SX = {
    position: "sticky",
    left: 0,
    zIndex: 2,
    bgcolor: "background.paper",
    borderRight: 1,
    borderRightColor: "divider",
};

const HIDDEN_SX = {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
};

const FIELD_SX = { minWidth: { xs: "100%", sm: 170 }, "& .MuiOutlinedInput-root": { bgcolor: "background.paper" } };

const avatarUser = (person) => ({ userId: person.userId, firstName: person.name, lastName: "" });

const weekTooltipLines = (week) => {
    const period = allocationPeriod({ startDate: week.start, endDate: week.end });
    if (week.level === "NOT_ALLOCATED") return [period, "Not allocated (0%)"];
    return [
        period,
        workloadLevel(week.level).label,
        workloadSplit(week),
        peakDayText(week),
    ].filter(Boolean);
};

// One weekly cell: shows total % with level color + icon + tooltip with thisProject/otherProjects split & peakDates
const HistoryWeekCell = ({ week, current }) => {
    const level = workloadLevel(week.level);
    const alert = isWorkloadAlert(week.level);
    const lines = weekTooltipLines(week);

    return (
        <TableCell
            align="center"
            sx={{
                px: 0.75,
                py: 1.25,
                bgcolor: current ? "navActive.background" : undefined,
                fontVariantNumeric: "tabular-nums",
            }}
        >
            <Tooltip
                title={lines.map((line) => (
                    <Box key={line}>{line}</Box>
                ))}
            >
                <Box
                    component="span"
                    sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 0.25,
                        fontWeight: alert ? 700 : 500,
                        color: level.tone,
                        cursor: "default",
                    }}
                >
                    <WorkloadLevelIcon level={week.level} />
                    {week.total}%
                    {level.label && <Box component="span" sx={HIDDEN_SX}>{`, ${level.label}`}</Box>}
                </Box>
            </Tooltip>
        </TableCell>
    );
};

// Reports → Workload history (R22, PMP-55, backend reports-docs.md §6).
// Defaults to the last 8 complete weeks; maximum 26 weeks; future weeks cannot be chosen (AC 27).
const WorkloadHistoryView = ({ workspace, project, projectId }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const fromParam = searchParams.get("from") ?? "";
    const toParam = searchParams.get("to") ?? "";

    const [draftDates, setDraftDates] = useState(null);
    const [activePreset, setActivePreset] = useState(!fromParam && !toParam ? 8 : null);
    const effectiveFrom = draftDates ? draftDates.from : fromParam;
    const effectiveTo = draftDates ? draftDates.to : toParam;

    const queryParams = workloadHistoryParams({ from: fromParam, to: toParam });
    const queryKey = JSON.stringify(queryParams);

    // First validate syntax/span without `today`, then validate against server `today` once loaded
    const initialRangeError = validateWorkloadHistoryRange({ from: effectiveFrom, to: effectiveTo });

    const reportState = useAsync(
        (signal) => getWorkloadHistoryReport(projectId, queryParams, signal),
        [projectId, queryKey],
        {
            enabled: !initialRangeError,
            fallback: "Couldn't load workload history. Please try again.",
            messages: WORKLOAD_HISTORY_ERROR_MESSAGES,
        },
    );
    const report = useKeptData(reportState, queryKey);

    useReloadOnFocus(reportState.reload);

    const serverToday = report?.today;
    const rangeError = validateWorkloadHistoryRange({ from: effectiveFrom, to: effectiveTo }, serverToday);
    const maxSelectableDate = serverToday ? sundayOfWeek(serverToday) : undefined;

    const applyRange = (nextFrom, nextTo) => {
        setDraftDates(null);
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            if (nextFrom && nextTo) {
                next.set("from", nextFrom);
                next.set("to", nextTo);
            } else {
                next.delete("from");
                next.delete("to");
            }
            return next;
        });
    };

    const handleDateChange = (field, value) => {
        setActivePreset(null);
        const baseFrom = effectiveFrom || report?.from || "";
        const baseTo = effectiveTo || report?.to || "";
        const nextFrom = field === "from" ? value : baseFrom;
        const nextTo = field === "to" ? value : baseTo;

        if (!nextFrom && !nextTo) {
            applyRange("", "");
            return;
        }
        if (!nextFrom || !nextTo) {
            setDraftDates({ from: nextFrom, to: nextTo });
            return;
        }
        applyRange(nextFrom, nextTo);
    };

    const handlePreset = (weeksCount) => {
        setActivePreset(weeksCount);
        if (weeksCount === 8) {
            applyRange("", "");
            return;
        }
        const preset = presetWorkloadHistoryRange(weeksCount, serverToday);
        if (preset) applyRange(preset.from, preset.to);
    };

    const displayedFrom = draftDates ? draftDates.from : (fromParam || report?.from || "");
    const displayedTo = draftDates ? draftDates.to : (toParam || report?.to || "");
    const people = report?.people ?? [];
    const weekColumns = people[0]?.weeks ?? [];

    return (
        <Stack spacing={2.5}>
            {/* Filters & presets */}
            <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                <TextField
                    type="date"
                    size="small"
                    label="From"
                    value={displayedFrom}
                    onChange={(e) => handleDateChange("from", e.target.value)}
                    error={Boolean(rangeError)}
                    slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: maxSelectableDate ? { max: maxSelectableDate } : undefined,
                    }}
                    sx={FIELD_SX}
                />
                <TextField
                    type="date"
                    size="small"
                    label="To"
                    value={displayedTo}
                    onChange={(e) => handleDateChange("to", e.target.value)}
                    error={Boolean(rangeError)}
                    helperText={rangeError}
                    slotProps={{
                        inputLabel: { shrink: true },
                        htmlInput: maxSelectableDate ? { max: maxSelectableDate } : undefined,
                    }}
                    sx={FIELD_SX}
                />
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    <Button size="small" variant={activePreset === 8 ? "contained" : "outlined"} onClick={() => handlePreset(8)}>
                        Last 8 weeks
                    </Button>
                    {serverToday && (
                        <>
                            <Button size="small" variant={activePreset === 12 ? "contained" : "outlined"} onClick={() => handlePreset(12)}>
                                Last 12 weeks
                            </Button>
                            <Button size="small" variant={activePreset === 26 ? "contained" : "outlined"} onClick={() => handlePreset(26)}>
                                Last 26 weeks
                            </Button>
                        </>
                    )}
                </Stack>
                {/* a Developer's file has only their own row, like the screen (the backend decides) */}
                <ExportButton
                    onExport={(format) => exportProjectReport(project, "workload-history", format, queryParams)}
                    disabled={Boolean(initialRangeError)}
                    sx={{ ml: "auto", height: 40 }}
                />
            </Stack>

            {/* Notice & link to upcoming Workload page (AC 30) */}
            <Alert
                severity="info"
                icon={<InfoOutlinedIcon fontSize="inherit" />}
                action={
                    <Button
                        component={RouterLink}
                        to={workloadPath(workspace, project)}
                        size="small"
                        color="inherit"
                        endIcon={<OpenInNewIcon fontSize="small" />}
                    >
                        Upcoming workload
                    </Button>
                }
            >
                Based on allocations as they are now.
            </Alert>

            {!report ? (
                <LoadState loading={!reportState.error} error={reportState.error} onRetry={reportState.reload} rows={6} />
            ) : (
                <Stack spacing={2} sx={{ opacity: reportState.loading ? 0.65 : 1 }}>
                    {/* Team line (managers only, AC 24 & AC 26) */}
                    {report.overallocatedPeople != null && (
                        <Typography variant="body2" color={report.overallocatedPeople > 0 ? "error.main" : "text.secondary"} sx={{ fontWeight: 500 }}>
                            {overallocatedTeamText(report.overallocatedPeople)}
                        </Typography>
                    )}

                    {people.length === 0 ? (
                        <Paper variant="outlined" elevation={0} sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                            <Typography color="text.secondary">No allocation history in this period.</Typography>
                        </Paper>
                    ) : (
                        <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden", ...reveal(0) }}>
                            <TableContainer sx={{ overflowX: "auto" }}>
                                <Table
                                    size="small"
                                    aria-label={report.scope === "OWN" ? "My workload history" : "Team workload history"}
                                    sx={{
                                        tableLayout: "fixed",
                                        minWidth: NAME_WIDTH + SUMMARY_WIDTH * 3 + weekColumns.length * WEEK_WIDTH,
                                    }}
                                >
                                    <colgroup>
                                        <col style={{ width: NAME_WIDTH }} />
                                        <col style={{ width: SUMMARY_WIDTH }} />
                                        <col style={{ width: SUMMARY_WIDTH }} />
                                        <col style={{ width: SUMMARY_WIDTH + 36 }} />
                                        {weekColumns.map((week) => (
                                            <col key={week.start} style={{ width: WEEK_WIDTH }} />
                                        ))}
                                    </colgroup>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell scope="col" sx={{ ...STICKY_SX, zIndex: 3, py: 1.25 }}>
                                                Person
                                            </TableCell>
                                            <TableCell align="right" scope="col" sx={{ py: 1.25 }}>
                                                Overallocated weeks
                                            </TableCell>
                                            <TableCell align="right" scope="col" sx={{ py: 1.25 }}>
                                                Average
                                            </TableCell>
                                            <TableCell align="right" scope="col" sx={{ py: 1.25, borderRight: 1, borderRightColor: "divider" }}>
                                                Highest
                                            </TableCell>
                                            {weekColumns.map((week) => {
                                                const current = isCurrentBucket(week, report.today);
                                                const { title, subtitle } = workloadColumnLabel(week, "week");
                                                return (
                                                    <TableCell
                                                        key={week.start}
                                                        align="center"
                                                        scope="col"
                                                        sx={{
                                                            px: 0.5,
                                                            py: 1.25,
                                                            bgcolor: current ? "navActive.background" : undefined,
                                                            verticalAlign: "top",
                                                        }}
                                                    >
                                                        <Typography
                                                            variant="subtitle2"
                                                            component="div"
                                                            sx={{ whiteSpace: "nowrap", color: current ? "navActive.text" : "text.primary" }}
                                                        >
                                                            {title}
                                                        </Typography>
                                                        {current ? (
                                                            <ToneChip tag label="This week" tone="navActive.text" />
                                                        ) : (
                                                            <Typography variant="caption" color="text.secondary" component="div" sx={{ whiteSpace: "nowrap" }}>
                                                                {subtitle}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {people.map((person) => {
                                            const former = person.currentMember === false;
                                            return (
                                                <TableRow
                                                    key={person.userId}
                                                    sx={{
                                                        "&:last-child > *": { borderBottom: 0 },
                                                        ...(former && { opacity: 0.72 }),
                                                    }}
                                                >
                                                    <TableCell component="th" scope="row" sx={{ ...STICKY_SX, py: 1.25 }}>
                                                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                                                            <UserAvatar user={avatarUser(person)} size={32} />
                                                            <Box sx={{ minWidth: 0 }}>
                                                                <Typography
                                                                    variant="body2"
                                                                    noWrap
                                                                    sx={{ fontWeight: 600, color: former ? "text.secondary" : "text.primary" }}
                                                                >
                                                                    {person.name}
                                                                </Typography>
                                                                {former && (
                                                                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                                                                        (former member)
                                                                    </Typography>
                                                                )}
                                                            </Box>
                                                        </Box>
                                                    </TableCell>
                                                    <TableCell
                                                        align="right"
                                                        sx={{
                                                            fontVariantNumeric: "tabular-nums",
                                                            fontWeight: person.overallocatedWeeks > 0 ? 700 : 400,
                                                            color: person.overallocatedWeeks > 0 ? "error.main" : "text.primary",
                                                        }}
                                                    >
                                                        {person.overallocatedWeeks}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                                        {person.averageWeekly}%
                                                    </TableCell>
                                                    <TableCell
                                                        align="right"
                                                        sx={{
                                                            fontVariantNumeric: "tabular-nums",
                                                            whiteSpace: "nowrap",
                                                            borderRight: 1,
                                                            borderRightColor: "divider",
                                                        }}
                                                    >
                                                        {formatHighestWeek(person.highest)}
                                                    </TableCell>
                                                    {(person.weeks ?? []).map((week) => (
                                                        <HistoryWeekCell
                                                            key={week.start}
                                                            week={week}
                                                            current={isCurrentBucket(week, report.today)}
                                                        />
                                                    ))}
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </Paper>
                    )}
                </Stack>
            )}
        </Stack>
    );
};

export default WorkloadHistoryView;