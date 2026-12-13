import { Link as RouterLink } from "react-router-dom";
import { Box, Button, IconButton, Paper, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import LoadState from "../general/LoadState";
import PageMessage from "../allocations/PageMessage";
import WorkloadTable from "./WorkloadTable";
import WorkloadWarnings from "./WorkloadWarnings";
import { useWorkload } from "./useWorkload";
import { PERMISSIONS } from "../../constants/projects";
import { useFillViewport } from "../../hooks/useFillViewport";
import { allocationsPath } from "../../utils/allocation";
import { canOpenProjectChat } from "../../utils/chat";
import { can } from "../../utils/project";
import { FROM_WORKLOAD, canSeeWorkload, isWorkloadEmpty, workloadRangeLabel } from "../../utils/workload";
import { hoverTransition, reveal } from "../../theme/motion";

// the controls share one height, so the row lines up
const CONTROL_HEIGHT = 34;
// the line of notes under the table, kept on the screen with it
const NOTES_HEIGHT = 36;

// Weekly / Daily: one quiet box, the chosen one filled gray (the blue button of the page is Create task)
const GRANULARITY_SX = {
  height: CONTROL_HEIGHT,
  p: "3px",
  border: 1,
  borderColor: "divider",
  borderRadius: 2,
  boxSizing: "border-box",
  "& .MuiToggleButton-root": {
    m: 0,
    px: 1.25,
    py: 0,
    border: 0,
    borderRadius: 1,
    fontSize: 13,
    fontWeight: 500,
    textTransform: "none",
    color: "text.secondary",
    "&.Mui-selected": { color: "text.primary" },
  },
};

const ARROW_SX = { width: CONTROL_HEIGHT, height: CONTROL_HEIGHT, color: "text.secondary" };

// Earlier / Today / Later; the arrows move by the length shown (the server's default, which they keep)
const RangeButtons = ({ workload }) => {
  const unit = workload.granularity === "day" ? "28 days" : "8 weeks";
  return (
    <Box sx={{ display: "flex", alignItems: "center" }}>
      <Tooltip title={`Earlier ${unit}`}>
        <span>
          <IconButton aria-label={`Earlier ${unit}`} disabled={!workload.canMove} onClick={() => workload.move(-1)} sx={ARROW_SX}>
            <ChevronLeftRoundedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Button color="inherit" onClick={workload.showToday} sx={{ height: CONTROL_HEIGHT }}>
        Today
      </Button>
      <Tooltip title={`Later ${unit}`}>
        <span>
          <IconButton aria-label={`Later ${unit}`} disabled={!workload.canMove} onClick={() => workload.move(1)} sx={ARROW_SX}>
            <ChevronRightRoundedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  );
};

// the bars' colors (loadTint)
const LEGEND = [
  { label: "Up to 80%", color: "primary.main" },
  { label: "Near full, 81 – 100%", color: "warning.main" },
  { label: "Over 100%", color: "error.main" },
];

// under the table: what the colors mean and what a number counts
const Notes = ({ granularity }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2.5, rowGap: 0.5, pt: 1.5, px: 0.5 }}>
    {LEGEND.map(({ label, color }) => (
      <Typography key={label} variant="caption" sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "text.secondary" }}>
        {/* a little stronger than the bars, since it's so small */}
        <Box component="span" aria-hidden sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color, opacity: 0.4 }} />
        {label}
      </Typography>
    ))}
    <Typography variant="caption" sx={{ ml: { md: "auto" }, color: "text.secondary" }}>
      {granularity === "week" && "A week shows its busiest day. "}
      Other active projects count too.
    </Typography>
  </Box>
);

// the page itself, once we know the caller may see it
const WorkloadView = ({ workspace, project, onBack }) => {
  const workload = useWorkload(project.id);
  const { data, loading, error } = workload;
  // on a computer a long team scrolls inside the table, under its headings, instead of the page
  const [tableRef, room] = useFillViewport();

  if (workload.errorCode === "RESOURCE_NOT_FOUND") {
    return <PageMessage title="No workload to show" text="Workload is for the project's members only." onBack={onBack} />;
  }
  if (workload.errorCode === "ACCESS_DENIED") {
    return <PageMessage title="No workload to show" text="Viewers don't see workload in this project." onBack={onBack} />;
  }

  // until the first answer, the project's own permissions say the same as the response (the backend decides by them),
  // so the title doesn't change when it arrives
  const own = data ? data.scope === "OWN" : !can(project, PERMISSIONS.ALLOCATION_VIEW_ALL);
  // rebalancing (§4): only for people who may change allocations; the Allocations page then leads back here
  const rebalancePath = data?.canManage ? (userId) => allocationsPath(workspace, project, userId) : null;
  const planned = data?.people.some((person) => !isWorkloadEmpty(person));

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 1.25, mb: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", flexGrow: 1, minWidth: 0 }}>
          <Tooltip title="Back to Overview">
            {/* its arrow, not its box, sits on the page's edge */}
            <IconButton aria-label="Back to Overview" onClick={onBack} sx={{ ...ARROW_SX, ml: -1 }}>
              <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.5, ml: 0.25 }}>
            {/* as strong as a sprint's name in the Backlog */}
            <Typography variant="h6" component="h2" sx={{ fontSize: 18, lineHeight: 1.3, letterSpacing: "-0.015em" }}>
              {own ? "My workload" : "Workload"}
            </Typography>
            <Typography variant="body2" aria-live="polite" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              {workloadRangeLabel(data)}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
          {data && <WorkloadWarnings data={data} rebalancePath={rebalancePath} linkState={FROM_WORKLOAD} height={CONTROL_HEIGHT} />}
          <ToggleButtonGroup
            exclusive
            value={workload.granularity}
            onChange={(_, value) => workload.changeGranularity(value)}
            aria-label="Show workload by"
            sx={GRANULARITY_SX}
          >
            <ToggleButton value="week">Weekly</ToggleButton>
            <ToggleButton value="day">Daily</ToggleButton>
          </ToggleButtonGroup>
          <RangeButtons workload={workload} />
          <Button
            variant="outlined"
            component={RouterLink}
            to={allocationsPath(workspace, project)}
            state={FROM_WORKLOAD}
            sx={{ height: CONTROL_HEIGHT }}
          >
            {own ? "My allocations" : "Allocations"}
          </Button>
        </Box>
      </Box>

      <Paper ref={tableRef} elevation={0} sx={{ border: 1, borderColor: "divider", overflow: "hidden" }}>
        {!data ? (
          <LoadState loading={!error} error={error} onRetry={workload.reload} rows={5} />
        ) : data.people.length === 0 ? (
          <Typography sx={{ p: 3, textAlign: "center", color: "text.secondary", ...reveal(0) }}>
            No one in this project can be allocated yet.
          </Typography>
        ) : (
          // dimmed while the next range or mode loads (the previous table stays until it arrives)
          <Box aria-busy={loading} sx={{ opacity: loading ? 0.55 : 1, transition: hoverTransition("opacity"), ...reveal(0) }}>
            <WorkloadTable
              data={data}
              personPath={rebalancePath}
              linkState={FROM_WORKLOAD}
              maxHeight={room ? { md: `${room - NOTES_HEIGHT}px` } : undefined}
            />
          </Box>
        )}
      </Paper>
      {/* nothing to explain while no one has a bar */}
      {planned && <Notes granularity={data.granularity} />}
    </Box>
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
