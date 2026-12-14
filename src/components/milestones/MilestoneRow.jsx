import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, LinearProgress, Menu, MenuItem, Typography } from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import QuietChip from "../general/QuietChip";
import { CARD_PX } from "../projects/overview/cardLayout";
import { MILESTONE_STATUS } from "../../constants/tasks";
import { milestonePath } from "../../utils/project";
import { progressLabel } from "../../utils/milestone";
import { formatDate } from "../../utils/format";

// The whole row opens the milestone, like the Status rows: the name is the link and its ::after covers the row (a
// "stretched link"), so the row stays one link for screen readers and the actions menu sits above it, clickable on
// its own. The state is the shared quiet chip (color only on the dot: red for overdue, green for reached). Used by the
// Overview's Milestones section and, without the actions and with a bar as wide as the card (`wideBar`), by the
// Progress report.
const MilestoneRow = ({ workspace, project, milestone, canManage = false, wideBar = false, onEdit, onDelete }) => {
    const [anchor, setAnchor] = useState(null);
    const st = MILESTONE_STATUS[milestone.status] ?? MILESTONE_STATUS.UPCOMING;
    const isEmpty = milestone.status === "EMPTY";

    return (
        <Box
            sx={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
                px: CARD_PX,
                py: 1.5,
                "&:hover": { bgcolor: "action.hover" },
                "&:has(a:focus-visible)": { bgcolor: "action.hover" },
            }}
        >
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 0.5 }}>
                    <Typography
                        component={RouterLink}
                        to={milestonePath(workspace, project, milestone.id)}
                        variant="body1"
                        sx={{
                            fontWeight: 600,
                            color: "text.primary",
                            textDecoration: "none",
                            "&::after": { content: '""', position: "absolute", inset: 0 },
                            "&:focus-visible": { outline: "none" },
                            "&:focus-visible::after": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
                        }}
                    >
                        {milestone.name}
                    </Typography>
                    <QuietChip tone={st.tone}>{st.label}</QuietChip>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {formatDate(milestone.targetDate)}
                    </Typography>
                </Box>

                {isEmpty ? (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        No tasks yet
                    </Typography>
                ) : (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mt: 1, maxWidth: wideBar ? "none" : 420 }}>
                        <LinearProgress
                            variant="determinate"
                            value={milestone.progress?.percent ?? 0}
                            color={milestone.status === "REACHED" ? "success" : milestone.status === "OVERDUE" ? "error" : "primary"}
                            // a thin bar on a neutral track (not a tint of the bar's color)
                            sx={{
                                flex: 1,
                                height: 4,
                                bgcolor: "action.selected",
                                "& .MuiLinearProgress-bar": { borderRadius: 999 },
                            }}
                        />
                        <Typography
                            variant="caption"
                            sx={{ color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
                        >
                            {progressLabel(milestone.progress)}
                        </Typography>
                    </Box>
                )}
            </Box>

            {canManage && (
                <>
                    {/* above the row's link */}
                    <IconButton
                        size="small"
                        aria-label={`Actions for ${milestone.name}`}
                        onClick={(e) => setAnchor(e.currentTarget)}
                        sx={{ position: "relative", zIndex: 1 }}
                    >
                        <MoreVertIcon fontSize="small" />
                    </IconButton>
                    <Menu
                        anchorEl={anchor}
                        open={Boolean(anchor)}
                        onClose={() => setAnchor(null)}
                        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                        transformOrigin={{ vertical: "top", horizontal: "right" }}
                    >
                        <MenuItem
                            onClick={() => {
                                setAnchor(null);
                                onEdit(milestone);
                            }}
                        >
                            Edit
                        </MenuItem>
                        <MenuItem
                            sx={{ color: "error.main" }}
                            onClick={() => {
                                setAnchor(null);
                                onDelete(milestone);
                            }}
                        >
                            Delete
                        </MenuItem>
                    </Menu>
                </>
            )}
        </Box>
    );
};

export default MilestoneRow;
