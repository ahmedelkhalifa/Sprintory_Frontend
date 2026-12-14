import { useState } from "react";
import { Alert, Box, Button, Collapse, Paper, Typography } from "@mui/material";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import LoadState from "../general/LoadState";
import VelocityChart from "./VelocityChart";
import VelocityTable from "./VelocityTable";
import { getVelocity } from "../../api/velocityApi";
import ExportButton from "./ExportButton";
import { FILTER_HEIGHT } from "./FilterSelect";
import ReportHeader from "./ReportHeader";
import { exportProjectReport } from "../../api/exportsApi";
import { useAsync } from "../../hooks/useAsync";
import { useFillViewport } from "../../hooks/useFillViewport";
import { prefersReducedMotion, reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";
import {
  EMPTY_VELOCITY_TEXT,
  VELOCITY_LIMIT,
  averageSummary,
  hasVelocity,
  lastSprintText,
  velocityCaption,
  velocityScopeText,
} from "../../utils/velocity";

// our own words for the refusals (burndown-docs §6); BAD_REQUEST keeps the backend's ("…only … Scrum projects.")
const VELOCITY_ERROR_MESSAGES = {
  ACCESS_DENIED: "Only project members can see the velocity chart.",
  RESOURCE_NOT_FOUND: "Project not found",
  BAD_REQUEST: null,
};

// refusals that a retry can't change: shown as a message, without "Try again"
const FINAL_ERRORS = new Set(["ACCESS_DENIED", "RESOURCE_NOT_FOUND", "BAD_REQUEST"]);

// One line above the chart: the average (what planning suggests), then in gray how the latest sprint went
const VelocitySummary = ({ velocity }) => {
  const average = averageSummary(velocity);

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 2.5, rowGap: 0.5 }}>
      {average && (
        <Typography variant="h4" component="p">
          {average.value}{" "}
          <Box component="span" sx={{ typography: "body1", fontWeight: 500 }}>
            {average.text}
          </Box>
        </Typography>
      )}
      <Typography variant="body2" sx={{ ml: { md: "auto" }, color: "text.secondary", overflowWrap: "anywhere" }}>
        {lastSprintText(velocity)}
      </Typography>
    </Box>
  );
};

// the chart with its key and note fills what's left of a desktop screen, so the page doesn't scroll for a few pixels:
// not lower than it can be read, nor taller than it needs
const MIN_CHART_HEIGHT = 280;
const MAX_CHART_HEIGHT = 560;
// phones scroll anyway: the bars keep their own height
const PHONE_CHART_HEIGHT = 400;

// no completed sprint yet: the story's message instead of an empty chart
const EmptyVelocity = () => (
  <Paper variant="outlined" sx={{ p: { xs: 4, sm: 6 }, textAlign: "center", ...reveal() }}>
    <InsightsOutlinedIcon fontSize="large" sx={{ color: "text.secondary", mb: 1 }} />
    <Typography sx={{ color: "text.secondary" }}>{EMPTY_VELOCITY_TEXT}</Typography>
  </Paper>
);

// Reports → Velocity (PMP-165, burndown-docs §7.3): the last completed sprints of the project as committed /
// completed bars with the average line. Read-only for everyone who can see the work (Viewers too). Always story
// points: the burndown's unit option never applies here. Not real-time, so it loads again when the window regains
// focus, keeping the chart on screen meanwhile. Headed like the burndown: the title with Export on its line, then
// one line of numbers over the chart, right on the page.
const VelocityView = ({ project, projectId, title }) => {
  const velocity = useAsync((signal) => getVelocity(projectId, { limit: VELOCITY_LIMIT }, signal), [projectId], {
    fallback: "Couldn't load the velocity. Please try again.",
    messages: VELOCITY_ERROR_MESSAGES,
  });

  const [showTable, setShowTable] = useState(false);
  const [chartRef, room] = useFillViewport(MIN_CHART_HEIGHT);

  useReloadOnFocus(velocity.reload);

  const data = velocity.data;
  const ready = hasVelocity(data);

  const renderVelocity = () => {
    if (!data && FINAL_ERRORS.has(velocity.errorCode)) {
      return (
        <Alert severity="info" variant="outlined">
          {velocity.error}
        </Alert>
      );
    }
    if (!data) return <LoadState loading={!velocity.error} error={velocity.error} onRetry={velocity.reload} rows={6} />;
    if (!ready) return <EmptyVelocity />;

    return (
      <Box>
        <Box sx={reveal(0)}>
          <VelocitySummary velocity={data} />
        </Box>
        <Box
          ref={chartRef}
          sx={{
            pt: 2,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            height: { md: Math.min(room ?? MIN_CHART_HEIGHT, MAX_CHART_HEIGHT) },
          }}
        >
          <VelocityChart
            velocity={data}
            sx={{ flex: { md: "1 1 0" }, minHeight: 0, height: { xs: PHONE_CHART_HEIGHT, md: "auto" }, ...reveal(1) }}
          />
          <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, ...reveal(2) }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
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
        </Box>
        {/* the chart fills the screen, so the table opens under it: go there */}
        <Collapse in={showTable} unmountOnExit onEntered={(node) => node.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" })}>
          <Paper variant="outlined" id="velocity-table" sx={{ mt: 2 }}>
            <VelocityTable velocity={data} />
          </Paper>
        </Collapse>
      </Box>
    );
  };

  return (
    <Box>
      <ReportHeader title={title} facts={velocityScopeText(data)}>
        {ready && (
          <ExportButton
            onExport={(format) => exportProjectReport(project, "velocity", format, { limit: VELOCITY_LIMIT })}
            sx={{ height: FILTER_HEIGHT }}
          />
        )}
      </ReportHeader>
      <Box sx={{ mt: 3 }}>{renderVelocity()}</Box>
    </Box>
  );
};

export default VelocityView;
