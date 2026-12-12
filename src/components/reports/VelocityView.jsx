import { useState } from "react";
import { Alert, Box, Button, Collapse, Paper, Stack, Typography } from "@mui/material";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import LoadState from "../general/LoadState";
import VelocityChart from "./VelocityChart";
import VelocityTable from "./VelocityTable";
import { getVelocity } from "../../api/velocityApi";
import ExportButton from "./ExportButton";
import { exportProjectReport } from "../../api/exportsApi";
import { useAsync } from "../../hooks/useAsync";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";
import {
  EMPTY_VELOCITY_TEXT,
  VELOCITY_LIMIT,
  formatPoints,
  hasVelocity,
  velocityCaption,
  velocityRows,
} from "../../utils/velocity";

// our own words for the refusals (burndown-docs §6); BAD_REQUEST keeps the backend's ("…only … Scrum projects.")
const VELOCITY_ERROR_MESSAGES = {
  ACCESS_DENIED: "Only project members can see the velocity chart.",
  RESOURCE_NOT_FOUND: "Project not found",
  BAD_REQUEST: null,
};

// refusals that a retry can't change: shown as a message, without "Try again"
const FINAL_ERRORS = new Set(["ACCESS_DENIED", "RESOURCE_NOT_FOUND", "BAD_REQUEST"]);

// the numbers above the chart: the average (what planning suggests), the latest sprint, and how many are shown
const VelocitySummary = ({ velocity }) => {
  const rows = velocityRows(velocity);
  const last = rows.at(-1);
  const items = [
    [
      "Average velocity",
      velocity.averageVelocity == null ? "—" : `${formatPoints(velocity.averageVelocity)} pts`,
      velocity.averageOf ? `Of the last ${velocity.averageOf === 1 ? "completed sprint" : `${velocity.averageOf} sprints`}` : "",
    ],
    ["Last sprint", `${formatPoints(last.completed)} of ${formatPoints(last.committed)} pts`, last.name],
    ["Sprints shown", String(rows.length), `Up to ${VELOCITY_LIMIT} completed`],
  ];

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 1.5 }}>
      {items.map(([label, value, hint]) => (
        <Paper key={label} variant="outlined" sx={{ px: 2, py: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="h6" component="p">
            {value}
          </Typography>
          {hint && (
            <Typography variant="caption" color="text.secondary" noWrap component="p" title={hint}>
              {hint}
            </Typography>
          )}
        </Paper>
      ))}
    </Box>
  );
};

// no completed sprint yet: the story's message instead of an empty chart
const EmptyVelocity = () => (
  <Paper variant="outlined" sx={{ p: { xs: 4, sm: 6 }, textAlign: "center", ...reveal() }}>
    <InsightsOutlinedIcon fontSize="large" sx={{ color: "text.secondary", mb: 1 }} />
    <Typography color="text.secondary">{EMPTY_VELOCITY_TEXT}</Typography>
  </Paper>
);

// Reports → Velocity (PMP-165, burndown-docs §7.3): the last completed sprints of the project as committed /
// completed bars with the average line. Read-only for everyone who can see the work (Viewers too). Always story
// points: the burndown's unit option never applies here. Not real-time, so it loads again when the window regains
// focus, keeping the chart on screen meanwhile.
const VelocityView = ({ project, projectId }) => {
  const velocity = useAsync((signal) => getVelocity(projectId, { limit: VELOCITY_LIMIT }, signal), [projectId], {
    fallback: "Couldn't load the velocity. Please try again.",
    messages: VELOCITY_ERROR_MESSAGES,
  });

  const [showTable, setShowTable] = useState(false);

  useReloadOnFocus(velocity.reload);

  const data = velocity.data;
  if (!data && FINAL_ERRORS.has(velocity.errorCode)) {
    return (
      <Alert severity="info" variant="outlined">
        {velocity.error}
      </Alert>
    );
  }
  if (!data) return <LoadState loading={!velocity.error} error={velocity.error} onRetry={velocity.reload} rows={6} />;
  if (!hasVelocity(data)) return <EmptyVelocity />;

  return (
    <Stack spacing={2}>
      <Box sx={{ display: "flex", justifyContent: "flex-end" }}>
        <ExportButton onExport={(format) => exportProjectReport(project, "velocity", format, { limit: VELOCITY_LIMIT })} />
      </Box>
      <Box sx={reveal(0)}>
        <VelocitySummary velocity={data} />
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, ...reveal(1) }}>
        <VelocityChart velocity={data} />
      </Paper>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, ...reveal(2) }}>
        <Typography variant="body2" color="text.secondary">
          {velocityCaption(data)}
        </Typography>
        <Button
          size="small"
          startIcon={<TableChartOutlinedIcon />}
          aria-expanded={showTable}
          aria-controls="velocity-table"
          onClick={() => setShowTable((shown) => !shown)}
        >
          {showTable ? "Hide table" : "Show as table"}
        </Button>
      </Box>
      <Collapse in={showTable} unmountOnExit>
        <Paper variant="outlined" id="velocity-table">
          <VelocityTable velocity={data} />
        </Paper>
      </Collapse>
    </Stack>
  );
};

export default VelocityView;
