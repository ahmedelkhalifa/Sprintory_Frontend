import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Box, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import ToneChip from "../general/ToneChip";
import RetroButton from "../retro/RetroButton";
import { SPRINT_STATUS } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { goalAchievedLabel, goalAchievedTone, sprintPath } from "../../utils/sprint";
import { formatEstimate } from "../../utils/task";

// smaller screens drop the less important columns, so the table never scrolls sideways
const edgeSx = { xs: 2, sm: 2.5 };
const statusCellSx = { width: 130 };
const datesCellSx = { display: { xs: "none", md: "table-cell" }, width: 230 };
const numberCellSx = { display: { xs: "none", sm: "table-cell" }, width: 90, textAlign: "right", fontVariantNumeric: "tabular-nums" };
const carriedCellSx = { ...numberCellSx, display: { xs: "none", md: "table-cell" }, width: 110 };
const goalCellSx = { display: { xs: "none", sm: "table-cell" }, width: 110 };
const retroCellSx = { width: 132, textAlign: "right", pr: edgeSx };

// a frozen number, "–" when the sprint didn't record it (e.g. imported from Jira)
const Points = ({ value, tone }) =>
    value == null ? (
        <Box component="span" sx={{ color: "text.secondary" }}>
            –
        </Box>
    ) : (
        <Box component="span" sx={{ color: tone }}>
            {formatEstimate(value)}
        </Box>
    );

// Completed and cancelled sprints, newest first, one row each: name (opens the sprint's page, which has the goal,
// the goal answer and note or the cancel reason in full), status, planned dates, the points done and carried over,
// whether the goal was met, and Create / Open retro. `sprints` are in the history endpoint's order (newest first).
const PreviousSprintsTable = ({ workspace, project, writable, sprints }) => {
    const navigate = useNavigate();

    return (
        <Table size="small" sx={{ tableLayout: "fixed" }}>
            <TableHead>
                <TableRow>
                    <TableCell sx={{ pl: edgeSx }}>Sprint</TableCell>
                    <TableCell sx={statusCellSx}>Status</TableCell>
                    <TableCell sx={datesCellSx}>Planned dates</TableCell>
                    <TableCell sx={numberCellSx}>Done</TableCell>
                    <TableCell sx={carriedCellSx}>Carried over</TableCell>
                    <TableCell sx={goalCellSx}>Goal met</TableCell>
                    <TableCell sx={retroCellSx}>
                        <Box component="span" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                            Retrospective
                        </Box>
                    </TableCell>
                </TableRow>
            </TableHead>
            <TableBody>
                {sprints.map((sprint) => {
                    const to = sprintPath(workspace, project, sprint.id);
                    const status = SPRINT_STATUS[sprint.status] ?? SPRINT_STATUS.COMPLETED;
                    const cancelled = sprint.status === "CANCELLED";
                    const goal = goalAchievedLabel(sprint.goalAchieved);
                    return (
                        <TableRow key={sprint.id} hover onClick={() => navigate(to)} sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 } }}>
                            <TableCell sx={{ pl: edgeSx }}>
                                {/* a real link too, so the row works with the keyboard and "open in new tab" */}
                                <Link
                                    component={RouterLink}
                                    to={to}
                                    color="text.primary"
                                    onClick={(e) => e.stopPropagation()}
                                    noWrap
                                    sx={{ display: "block", fontWeight: 600 }}
                                >
                                    {sprint.name}
                                </Link>
                            </TableCell>
                            <TableCell sx={statusCellSx}>
                                <ToneChip label={status.label} tone={status.tone} />
                            </TableCell>
                            <TableCell sx={{ ...datesCellSx, color: "text.secondary" }}>
                                <Typography variant="body2" noWrap>
                                    {sprint.startDate && sprint.endDate ? `${formatDate(sprint.startDate)} – ${formatDate(sprint.endDate)}` : "No dates"}
                                </Typography>
                            </TableCell>
                            <TableCell sx={numberCellSx}>
                                <Points value={sprint.completedPoints} />
                            </TableCell>
                            <TableCell sx={carriedCellSx}>
                                <Points value={sprint.unfinishedPoints} tone={sprint.unfinishedPoints > 0 ? "warning.main" : "text.primary"} />
                            </TableCell>
                            <TableCell sx={goalCellSx}>
                                {/* a cancel has no goal answer */}
                                <Typography variant="body2" sx={{ fontWeight: goal ? 600 : 400, color: goalAchievedTone(sprint.goalAchieved) }}>
                                    {cancelled ? "–" : goal || "–"}
                                </Typography>
                            </TableCell>
                            <TableCell sx={retroCellSx} onClick={(e) => e.stopPropagation()}>
                                <RetroButton sprint={sprint} workspace={workspace} project={project} writable={writable} variant="outlined" />
                            </TableCell>
                        </TableRow>
                    );
                })}
            </TableBody>
        </Table>
    );
};

export default PreviousSprintsTable;