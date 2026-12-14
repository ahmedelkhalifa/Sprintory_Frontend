import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Collapse,
  IconButton,
  LinearProgress,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import UserAvatar from "../general/UserAvatar";
import {
  ALLOCATION_STATUS,
  allocationCountText,
  allocationDate,
  allocationEndText,
  allocationPeriod,
  allocationStatus,
  currentPercentTone,
} from "../../utils/allocation";
import { taskPath } from "../../utils/task";

// the table's first column lines up with the name (after the avatar) on wider screens
const FIRST_COLUMN_PL = { xs: 2, sm: 10 };
const LAST_COLUMN_PR = { xs: 2, sm: 3 };

// ALLOCATION | START | END | STATUS
const HEAD_SX = { typography: "caption", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "text.secondary" };

// read only by screen readers (px on purpose: in sx a plain 1 means 100%, which made the page scroll)
const HIDDEN_SX = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

const avatarUser = (user) => ({ userId: user.id, firstName: user.name, lastName: "" });

// one allocation: its share (for a task one, the task under it, then the note as plain text), start, end ("Ongoing"
// without one) and state with a dot; an ended one greyed out. Edit / Remove for people who may change it
const AllocationRow = ({ workspace, project, allocation, today, canManage, actions }) => {
  const statusKey = allocationStatus(allocation, today);
  const status = ALLOCATION_STATUS[statusKey];
  const ended = statusKey === "ENDED";
  const { task } = allocation;
  const label = `${allocation.percent}% ${task ? `on ${task.key} ` : ""}(${allocationPeriod(allocation)})`;
  const textColor = ended ? "text.disabled" : "text.primary";
  const quietColor = ended ? "text.disabled" : "text.secondary";

  return (
    <TableRow sx={{ "&:last-child td": { borderBottom: 0 } }}>
      <TableCell sx={{ pl: FIRST_COLUMN_PL, color: textColor }}>
        <Typography variant="body2" sx={{ fontWeight: 600, color: "inherit" }}>
          {allocation.percent}%
        </Typography>
        {task && (
          <Typography variant="body2" noWrap sx={{ maxWidth: 360, color: "inherit" }}>
            <Link component={RouterLink} to={taskPath(workspace, project, task.id)} underline="hover" sx={{ fontWeight: 600 }}>
              {task.key}
            </Link>{" "}
            <Box component="span" title={task.title}>
              {task.title}
            </Box>
          </Typography>
        )}
        {/* plain React text, never HTML */}
        {allocation.note && (
          <Typography variant="body2" sx={{ mt: 0.25, maxWidth: 360, color: quietColor, overflowWrap: "anywhere" }}>
            {allocation.note}
          </Typography>
        )}
      </TableCell>
      <TableCell sx={{ color: textColor, whiteSpace: "nowrap" }}>{allocationDate(allocation.startDate)}</TableCell>
      <TableCell sx={{ color: allocation.endDate ? textColor : quietColor, whiteSpace: "nowrap" }}>
        {allocationEndText(allocation)}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: "nowrap", ...(!canManage && { pr: LAST_COLUMN_PR }) }}>
        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, color: status.tone, fontWeight: 500 }}>
          <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "currentColor" }} />
          {status.label}
        </Box>
      </TableCell>
      {canManage && (
        <TableCell align="right" sx={{ whiteSpace: "nowrap", pr: { xs: 1, sm: 2 } }}>
          <Tooltip title="Edit">
            <IconButton size="small" aria-label={`Edit allocation ${label}`} onClick={() => actions.edit(allocation)}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Remove">
            <IconButton size="small" aria-label={`Remove allocation ${label}`} onClick={() => actions.remove(allocation)}>
              <DeleteOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </TableCell>
      )}
    </TableRow>
  );
};

// "Total allocation 90%" over a bar: the person's project allocation running today (the list's `current`), green up
// to 80%, amber above. The number is the text; the bar only shows it
const CurrentShare = ({ percent }) => {
  const tone = currentPercentTone(percent);
  return (
    <Box sx={{ width: { xs: "100%", sm: 200 }, order: { xs: 3, sm: 0 } }}>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
        <Typography variant="body2" color="text.secondary">
          Total allocation
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {percent}%
        </Typography>
      </Box>
      <LinearProgress
        variant="determinate"
        value={Math.min(percent, 100)}
        aria-hidden
        sx={{
          mt: 0.75,
          height: 6,
          bgcolor: "action.hover",
          "& .MuiLinearProgress-bar": { borderRadius: 999, bgcolor: tone ?? "transparent" },
        }}
      />
    </Box>
  );
};

// One person on the Allocations page, as a card: avatar, name and how many allocations they have here, their share
// today with a bar, Allocate (managers) and the chevron; expanded, every allocation of theirs here as a table.
const PersonAllocationCard = ({ workspace, project, person, today, canManage, expanded, onToggle, actions }) => {
  const { user, allocations } = person;
  const regionId = `allocations-of-${user.id}`;

  return (
    <Paper elevation={0} component="li" sx={{ listStyle: "none", border: 1, borderColor: "divider", overflow: "hidden" }}>
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: { xs: "wrap", sm: "nowrap" }, gap: { xs: 1.5, sm: 2.5 }, px: { xs: 2, sm: 3 }, py: 2 }}>
        <UserAvatar user={avatarUser(user)} size={40} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600 }} noWrap>
            {user.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {allocationCountText(allocations.length)}
          </Typography>
        </Box>
        <CurrentShare percent={person.current?.percent ?? 0} />
        {canManage && (
          <Button size="small" startIcon={<AddIcon />} onClick={() => actions.allocate(user.id)} aria-label={`Allocate ${user.name}`}>
            Allocate
          </Button>
        )}
        <Tooltip title={expanded ? "Hide allocations" : "Show allocations over time"}>
          <IconButton
            size="small"
            aria-expanded={expanded}
            aria-controls={regionId}
            aria-label={`${expanded ? "Hide" : "Show"} ${user.name}'s allocations`}
            onClick={onToggle}
          >
            <ExpandMoreIcon sx={{ transform: expanded ? "rotate(180deg)" : "none", transition: "transform 150ms" }} />
          </IconButton>
        </Tooltip>
      </Box>

      <Collapse in={expanded} unmountOnExit>
        <Box id={regionId} sx={{ borderTop: 1, borderColor: "divider" }}>
          {allocations.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1.5, pl: FIRST_COLUMN_PL }}>
              No allocations yet.
            </Typography>
          ) : (
            <TableContainer sx={{ position: "relative", overflowX: "auto" }}>
              <Table size="small" aria-label={`${user.name}'s allocations`}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ ...HEAD_SX, pl: FIRST_COLUMN_PL }}>Allocation</TableCell>
                    <TableCell sx={HEAD_SX}>Start</TableCell>
                    <TableCell sx={HEAD_SX}>End</TableCell>
                    <TableCell align="right" sx={{ ...HEAD_SX, ...(!canManage && { pr: LAST_COLUMN_PR }) }}>
                      Status
                    </TableCell>
                    {canManage && (
                      <TableCell sx={HEAD_SX}>
                        <Box component="span" sx={HIDDEN_SX}>
                          Actions
                        </Box>
                      </TableCell>
                    )}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {allocations.map((allocation) => (
                    <AllocationRow
                      key={allocation.id}
                      workspace={workspace}
                      project={project}
                      allocation={allocation}
                      today={today}
                      canManage={canManage}
                      actions={actions}
                    />
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
};

export default PersonAllocationCard;
