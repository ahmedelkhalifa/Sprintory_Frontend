import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Divider,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import PageMessage from "../allocations/PageMessage";
import WorkloadTable from "./WorkloadTable";
import WorkloadWarnings from "./WorkloadWarnings";
import { useWorkload } from "./useWorkload";
import { PERMISSIONS } from "../../constants/projects";
import { allocationsPath } from "../../utils/allocation";
import { canOpenProjectChat } from "../../utils/chat";
import { can } from "../../utils/project";
import { FROM_WORKLOAD, canSeeWorkload, workloadRangeLabel } from "../../utils/workload";
import { hoverTransition, pressable, reveal } from "../../theme/motion";

// the controls share one height, so the row lines up
const CONTROL_HEIGHT = 34;

// Weekly / Daily: a blue outline, the chosen one filled blue (the theme's toggles are neutral)
const GRANULARITY_SX = {
  bgcolor: "background.paper",
  "& .MuiToggleButton-root": {
    height: CONTROL_HEIGHT,
    px: 2,
    textTransform: "none",
    fontWeight: 600,
    color: "navActive.text",
    borderColor: "primary.main",
    // its colors change on the hover timing, and it keeps the theme's press
    ...pressable(0.96, hoverTransition("background-color", "color")),
    "&:hover": { bgcolor: "action.hover" },
  },
  "& .MuiToggleButton-root.Mui-selected": {
    bgcolor: "primary.main",
    color: "primary.contrastText",
    "&:hover": { bgcolor: "primary.dark" },
  },
};

// Today: blue text and outline. The theme makes every outlined button neutral with this same selector, so it is
// repeated here to win
const TODAY_SX = {
  height: CONTROL_HEIGHT,
  fontWeight: 600,
  "&.MuiButton-outlined.MuiButton-colorPrimary": {
    color: "navActive.text",
    borderColor: "primary.main",
    "&:hover": { bgcolor: "action.hover", borderColor: "primary.main" },
  },
};

// Earlier / Later: square buttons with a hairline border
const ARROW_SX = {
  width: CONTROL_HEIGHT,
  height: CONTROL_HEIGHT,
  border: 1,
  borderColor: "divider",
  bgcolor: "background.paper",
  "&:hover": { bgcolor: "action.hover" },
};

// one color in the legend: a swatch, the range in bold and its name
const LegendItem = ({ color, range, label }) => (
  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
    <Box aria-hidden sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: color, flexShrink: 0 }} />
    <Typography variant="body2">
      <Box component="span" sx={{ fontWeight: 600 }}>
        {range}
      </Box>{" "}
      <Box component="span" sx={{ color: "text.secondary" }}>
        {label}
      </Box>
    </Typography>
  </Box>
);

// what the colors mean, under the controls
const Legend = ({ granularity, own }) => (
  <Box>
    <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 3, rowGap: 0.5 }}>
      <LegendItem color="success.main" range="Up to 80%" label="" />
      <LegendItem color="warning.main" range="81–100%" label="Near full" />
      <LegendItem color="error.main" range="Over 100%" label="Overallocated" />
    </Box>
    <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
      {granularity === "week" && "A week shows its busiest day. "}
      {own
        ? "Percentages include all your active projects, not only this one."
        : "Percentages include all of each person's active projects, not only this one."}
    </Typography>
  </Box>
);

// Weekly / Daily, Earlier / Today / Later and the period shown
const RangeControls = ({ workload }) => {
  const { data, granularity, canMove } = workload;
  // the server's default lengths, which Earlier / Later keep
  const unit = granularity === "day" ? "28 days" : "8 weeks";
  return (
    <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
      <ToggleButtonGroup
        exclusive
        value={granularity}
        onChange={(_, value) => workload.changeGranularity(value)}
        aria-label="Show workload by"
        sx={GRANULARITY_SX}
      >
        <ToggleButton value="week">Weekly</ToggleButton>
        <ToggleButton value="day">Daily</ToggleButton>
      </ToggleButtonGroup>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Tooltip title={`Earlier ${unit}`}>
          <span>
            <IconButton aria-label={`Earlier ${unit}`} disabled={!canMove} onClick={() => workload.move(-1)} sx={ARROW_SX}>
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Button variant="outlined" onClick={workload.showToday} sx={TODAY_SX}>
          Today
        </Button>
        <Tooltip title={`Later ${unit}`}>
          <span>
            <IconButton aria-label={`Later ${unit}`} disabled={!canMove} onClick={() => workload.move(1)} sx={ARROW_SX}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      <Typography variant="subtitle1" aria-live="polite">
        {workloadRangeLabel(data)}
      </Typography>
    </Box>
  );
};

// the page itself, once we know the caller may see it
const WorkloadView = ({ workspace, project, onBack }) => {
  const workload = useWorkload(project.id);
  const { data, loading, error } = workload;

  if (workload.errorCode === "RESOURCE_NOT_FOUND") {
    return <PageMessage title="No workload to show" text="Workload is for the project's members only." onBack={onBack} />;
  }
  if (workload.errorCode === "ACCESS_DENIED") {
    return <PageMessage title="No workload to show" text="Viewers don't see workload in this project." onBack={onBack} />;
  }

  // until the first answer, the project's own permissions say the same as the response (the backend decides by them),
  // so the title and the Read-only tag don't change when it arrives
  const own = data ? data.scope === "OWN" : !can(project, PERMISSIONS.ALLOCATION_VIEW_ALL);
  const readOnly = data ? !data.canManage : !can(project, PERMISSIONS.ALLOCATION_MANAGE);
  // rebalancing (§4): only for people who may change allocations; the Allocations page then leads back here
  const rebalancePath = data?.canManage ? (userId) => allocationsPath(workspace, project, userId) : null;

  return (
    <Stack spacing={2.5}>
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: { xs: 2, sm: 3 } }}>
        <Button size="small" startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ ml: -1, mb: 1.5 }}>
          Back to overview
        </Button>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5, flex: 1, minWidth: 220 }}>
            <Typography variant="h4" component="h1">
              {own ? "My workload" : "Workload"}
            </Typography>
            {readOnly && <ToneChip tag label="Read-only" icon={<LockOutlinedIcon />} />}
          </Box>
          <Button
            variant="outlined"
            startIcon={<GroupsOutlinedIcon />}
            component={RouterLink}
            to={allocationsPath(workspace, project)}
            state={FROM_WORKLOAD}
          >
            {own ? "My allocations" : "Allocations"}
          </Button>
        </Box>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          {own
            ? "How much of your working time is allocated, in this project and your other active projects."
            : "How much of each person's working time is allocated, in this project and their other active projects."}
        </Typography>

        <Box sx={{ mt: 2.5 }}>
          <RangeControls workload={workload} />
        </Box>
        <Divider sx={{ my: 2 }} />
        <Legend granularity={workload.granularity} own={own} />
      </Paper>

      {data && (
        <Box sx={{ opacity: loading ? 0.55 : 1, transition: hoverTransition("opacity") }}>
          <WorkloadWarnings data={data} rebalancePath={rebalancePath} linkState={FROM_WORKLOAD} />
        </Box>
      )}

      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
        {!data ? (
          <LoadState loading={!error} error={error} onRetry={workload.reload} rows={5} />
        ) : data.people.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 3, textAlign: "center", ...reveal(0) }}>
            No one in this project can be allocated yet.
          </Typography>
        ) : (
          // dimmed while the next range or mode loads (the previous table stays until it arrives)
          <Box aria-busy={loading} sx={{ opacity: loading ? 0.55 : 1, transition: hoverTransition("opacity"), ...reveal(0) }}>
            <WorkloadTable data={data} personPath={rebalancePath} linkState={FROM_WORKLOAD} />
          </Box>
        )}
      </Paper>
    </Stack>
  );
};

// The Workload page (PMP-53): its own url `…/projects/:projectId/workload` beside the Allocations page, not a tab.
// Managers (`scope: "ALL"`) see everyone who can be allocated, the others "My workload", only their own row. Only
// members whose role holds ALLOCATION_VIEW_OWN may see it (no Viewers, no workspace admin outside the project);
// anyone else gets the message without a request.
const WorkloadPage = ({ workspace, project, onBack }) => {
  if (!canSeeWorkload(project)) {
    const text = canOpenProjectChat(project)
      ? "Viewers don't see workload in this project."
      : "Workload is for the project's members only.";
    return <PageMessage title="No workload to show" text={text} onBack={onBack} />;
  }
  return <WorkloadView workspace={workspace} project={project} onBack={onBack} />;
};

export default WorkloadPage;
