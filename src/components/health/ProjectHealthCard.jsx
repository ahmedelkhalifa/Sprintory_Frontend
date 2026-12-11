import { Link as RouterLink } from "react-router-dom";
import { Box, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import PeopleOutlinedIcon from "@mui/icons-material/PeopleOutlined";
import OverviewSection from "../projects/overview/OverviewSection";
import { CARD_PX } from "../projects/overview/cardLayout";
import ProjectStats from "../projects/overview/ProjectStats";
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

const rowSx = { px: CARD_PX, py: 1.25, gap: 1.5 };

// several overdue milestones: the Overview's own Milestones section, further down the same page
const scrollToSection = (id) =>
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });

// the right side of a row: the count as a quiet chip with a dot in the signal's color, or a plain muted "None" (no
// green check: a healthy project would show a column of them, and the word already says it)
const SignalValue = ({ row }) =>
  row.pill ? (
    <HealthPill tone={row.tone} quiet>
      {row.pill}
    </HealthPill>
  ) : (
    <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
      None
    </Typography>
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

// the health part under the progress, members only: the signal rows, or the load state / "no longer tracked"
const HealthSignals = ({ state, rows }) => {
  if (!state.data) {
    return <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} px={CARD_PX} avatar={false} />;
  }
  if (rows.length === 0) {
    // completed or archived: nothing is calculated (signals is null)
    return (
      <Typography variant="body2" color="text.secondary" sx={{ px: CARD_PX, py: 2, ...reveal(0) }}>
        Risks are no longer tracked for this project.
      </Typography>
    );
  }
  return (
    <List disablePadding aria-label="Risks" sx={{ pb: 1, ...reveal(0) }}>
      {rows.map((row, index) => (
        <SignalRow key={row.id} row={row} last={index === rows.length - 1} />
      ))}
    </List>
  );
};

// The Overview's "Status" section, at the top of the side panel: the project's health (R24, PMP-184, backend
// project-health-docs.md §7.1) and its task progress in one place. The backend's health label as a quiet chip on the
// right (its reasons on hover), the most serious reason in one line under the title, then the task progress
// (ProjectStats), then a row per signal, most serious first: overdue milestones, a sprint that is behind (only then),
// overdue tasks, schedule conflicts and overallocated people (PM / PO / SM only: null for everyone else, and then the
// row isn't there at all). A row with a count links to its page; at none it shows a muted "None". A completed or archived
// project only shows its state. The health is for project members only (`member`; a workspace admin outside the
// project would get 404 and only sees the progress). Not real-time: it loads when the Overview opens and again when
// the window regains focus, like the reports.
const ProjectHealthCard = ({ workspace, project, member, taskVersion }) => {
  const state = useAsync((signal) => getProjectHealth(project.id, signal), [project.id], {
    enabled: member,
    fallback: "Couldn't load the project health.",
  });
  useReloadOnFocus(state.reload);
  const health = member ? state.data : null;
  const rows = healthSignalRows(health, workspace, project);

  return (
    <OverviewSection
      title="Status"
      subtitle={member ? healthHeadline(health) : undefined}
      action={member && <HealthLabel health={health} size="medium" quiet />}
    >
      <ProjectStats project={project} taskVersion={taskVersion} />
      {member && (
        // the risks under the progress, behind a hairline
        <Box sx={{ borderTop: 1, borderColor: "divider" }}>
          <HealthSignals state={state} rows={rows} />
        </Box>
      )}
    </OverviewSection>
  );
};

export default ProjectHealthCard;
