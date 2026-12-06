import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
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
import LoadState from "../general/LoadState";
import PageMessage from "../allocations/PageMessage";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import WorkloadTable from "./WorkloadTable";
import { useWorkload } from "./useWorkload";
import { allocationsPath } from "../../utils/allocation";
import { canOpenProjectChat } from "../../utils/chat";
import { canSeeWorkload, workloadRangeLabel } from "../../utils/workload";
import { hoverTransition, reveal } from "../../theme/motion";

// what the colors mean, under the controls
const Legend = ({ granularity }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2.5, rowGap: 0.5 }}>
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "warning.main" }}>
      <WorkloadLevelIcon level="NEAR_FULL" size={16} />
      <Typography variant="caption" sx={{ fontWeight: 600 }}>
        81–100% Near full
      </Typography>
    </Box>
    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "error.main" }}>
      <WorkloadLevelIcon level="OVERALLOCATED" size={16} />
      <Typography variant="caption" sx={{ fontWeight: 600 }}>
        Over 100% Overallocated
      </Typography>
    </Box>
    <Typography variant="caption" color="text.secondary">
      {granularity === "day"
        ? "This project plus the person's other active projects."
        : "A week shows its busiest day: this project plus the person's other active projects."}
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
        size="small"
        value={granularity}
        onChange={(_, value) => workload.changeGranularity(value)}
        aria-label="Show workload by"
        sx={{ bgcolor: "background.paper" }}
      >
        <ToggleButton value="week" sx={{ textTransform: "none", px: 1.75 }}>
          Weekly
        </ToggleButton>
        <ToggleButton value="day" sx={{ textTransform: "none", px: 1.75 }}>
          Daily
        </ToggleButton>
      </ToggleButtonGroup>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Tooltip title={`Earlier ${unit}`}>
          <span>
            <IconButton size="small" aria-label={`Earlier ${unit}`} disabled={!canMove} onClick={() => workload.move(-1)}>
              <ChevronLeftIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Button size="small" variant="outlined" disabled={workload.atToday} onClick={workload.showToday}>
          Today
        </Button>
        <Tooltip title={`Later ${unit}`}>
          <span>
            <IconButton size="small" aria-label={`Later ${unit}`} disabled={!canMove} onClick={() => workload.move(1)}>
              <ChevronRightIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      <Typography variant="body2" color="text.secondary" aria-live="polite">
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

  const own = data?.scope === "OWN";

  return (
    <Stack spacing={2.5}>
      <Box>
        <Button size="small" color="inherit" startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ mb: 1 }}>
          Back to Overview
        </Button>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
              {own ? "My workload" : "Workload"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {own
                ? "Your planned share of full time, in this project and your other active projects. Read-only."
                : "Each person's planned share of full time, in this project and their other active projects."}
            </Typography>
          </Box>
          <Button variant="outlined" startIcon={<GroupsOutlinedIcon />} component={RouterLink} to={allocationsPath(workspace, project)}>
            {own ? "My allocations" : "Allocations"}
          </Button>
        </Box>
      </Box>

      <Stack spacing={1}>
        <RangeControls workload={workload} />
        <Legend granularity={workload.granularity} />
      </Stack>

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
            <WorkloadTable data={data} />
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
