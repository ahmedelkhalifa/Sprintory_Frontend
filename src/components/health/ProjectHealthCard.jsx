import { Link as RouterLink } from "react-router-dom";
import { Box, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import MonitorHeartOutlinedIcon from "@mui/icons-material/MonitorHeartOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import CheckIcon from "@mui/icons-material/Check";
import OverviewCard from "../projects/overview/OverviewCard";
import LoadState from "../general/LoadState";
import HealthLabel from "./HealthLabel";
import HealthPill from "./HealthPill";
import { getProjectHealth } from "../../api/projectHealthApi";
import { useAsync } from "../../hooks/useAsync";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import { healthHeadline, healthSignalRows } from "../../utils/projectHealth";
import { prefersReducedMotion, reveal } from "../../theme/motion";

// one icon per signal, before its name
const ROW_ICONS = {
  overdueMilestones: FlagOutlinedIcon,
  sprintBehind: TrendingDownIcon,
  overdueTasks: ScheduleOutlinedIcon,
  scheduleConflicts: EventBusyOutlinedIcon,
  overallocatedPeople: PeopleOutlinedIcon,
};

const rowSx = { px: { xs: 2, sm: 2.5 }, py: 1.25, gap: 1.5 };

// several overdue milestones: the Overview's own Milestones section, further down the same page
const scrollToSection = (id) =>
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });

// the right side of a row: the count as a pill in the signal's color, or "None" with a check
const SignalValue = ({ row }) =>
  row.pill ? (
    <HealthPill tone={row.tone}>{row.pill}</HealthPill>
  ) : (
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "text.secondary", flexShrink: 0 }}>
      <CheckIcon sx={{ fontSize: 16, color: "success.main" }} />
      <Typography variant="caption" sx={{ fontWeight: 600 }}>
        None
      </Typography>
    </Box>
  );

// one signal: icon, name and value. With a count the whole row is the link (to its page, or a scroll for several
// milestones); at none it is plain text
const SignalRow = ({ row, last }) => {
  const Icon = ROW_ICONS[row.id];
  const content = (
    <>
      <ListItemIcon sx={{ minWidth: 0, color: "text.secondary" }}>
        <Icon fontSize="small" />
      </ListItemIcon>
      <ListItemText primary={row.title} slotProps={{ primary: { variant: "body2", noWrap: true } }} sx={{ my: 0, minWidth: 0 }} />
      <SignalValue row={row} />
    </>
  );

  if (!row.to && !row.scrollTo) {
    return (
      <ListItem divider={!last} sx={rowSx}>
        {content}
      </ListItem>
    );
  }
  const link = row.to ? { component: RouterLink, to: row.to } : { onClick: () => scrollToSection(row.scrollTo) };
  return (
    <ListItem disablePadding divider={!last}>
      <ListItemButton {...link} aria-label={`${row.title}: ${row.label}`} sx={rowSx}>
        {content}
      </ListItemButton>
    </ListItem>
  );
};

// The Overview's "Project health" card (R24, PMP-184, backend project-health-docs.md §7.1), at the top of the side
// column: the backend's label as a pill (its reasons on hover), the most serious reason in one line under the title,
// then a row per signal, most serious first: overdue milestones, a sprint that is behind (only then), overdue tasks,
// schedule conflicts and overallocated people (PM / PO / SM only: null for everyone else, and then the row isn't
// there at all). A row with a count links to its page; at none it shows "None". A completed or archived project only
// shows its state. Project members only (the Overview checks): a workspace admin outside the project would get 404.
// Not real-time: it loads when the Overview opens and again when the window regains focus, like the reports.
const ProjectHealthCard = ({ workspace, project }) => {
  const state = useAsync((signal) => getProjectHealth(project.id, signal), [project.id], {
    fallback: "Couldn't load the project health.",
  });
  useReloadOnFocus(state.reload);
  const health = state.data;
  const rows = healthSignalRows(health, workspace, project);

  return (
    <OverviewCard
      Icon={MonitorHeartOutlinedIcon}
      title="Project health"
      subtitle={healthHeadline(health)}
      action={<HealthLabel health={health} size="medium" />}
    >
      {!health ? (
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} />
      ) : rows.length === 0 ? (
        // completed or archived: nothing is calculated (signals is null)
        <Typography variant="body2" color="text.secondary" sx={{ px: { xs: 2, sm: 2.5 }, py: 1.75, ...reveal(0) }}>
          Risks are no longer tracked for this project.
        </Typography>
      ) : (
        <List disablePadding sx={reveal(0)}>
          {rows.map((row, index) => (
            <SignalRow key={row.id} row={row} last={index === rows.length - 1} />
          ))}
        </List>
      )}
    </OverviewCard>
  );
};

export default ProjectHealthCard;
