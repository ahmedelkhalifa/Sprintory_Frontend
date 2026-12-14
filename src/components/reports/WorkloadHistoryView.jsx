import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Paper, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import WorkloadNotes, { NOTES_HEIGHT } from "../workload/WorkloadNotes";
import WorkloadTable from "../workload/WorkloadTable";
import ExportButton from "./ExportButton";
import { FILTER_HEIGHT } from "./FilterSelect";
import ReportHeader from "./ReportHeader";
import WeeksRange from "./WeeksRange";
import { exportProjectReport } from "../../api/exportsApi";
import { getWorkloadHistoryReport } from "../../api/reportsApi";
import { useAsync } from "../../hooks/useAsync";
import { useFillViewport } from "../../hooks/useFillViewport";
import { useKeptData } from "../../hooks/useKeptData";
import { hoverTransition, reveal } from "../../theme/motion";
import { workloadPath, workloadRangeLabel } from "../../utils/workload";
import {
  WORKLOAD_HISTORY_DEFAULT_WEEKS,
  WORKLOAD_HISTORY_ERROR_MESSAGES,
  highestWeekText,
  historyHeadline,
  historyPersonText,
  historyTable,
  presetWorkloadHistoryRange,
  validateWorkloadHistoryRange,
  workloadHistoryParams,
  workloadHistoryPreset,
} from "../../utils/workloadHistory";
import { useReloadOnFocus } from "./useReloadOnFocus";

// One line above the table. For managers how many people went over 100% (red when any); for a person's own history
// their average, with the weeks over and the highest one in gray
const HistorySummary = ({ report }) => {
  const { value, text, detail, over } = historyHeadline(report);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 2.5, rowGap: 0.5 }}>
      <Typography variant="h4" component="p">
        {value && (
          <Box component="span" sx={{ color: over ? "error.main" : undefined }}>
            {value}{" "}
          </Box>
        )}
        <Box component="span" sx={value ? { typography: "body1", fontWeight: 500 } : { typography: "h6" }}>
          {text}
        </Box>
      </Typography>
      {detail && (
        <Typography variant="body2" sx={{ ml: { md: "auto" }, color: "text.secondary" }}>
          {detail}
        </Typography>
      )}
    </Box>
  );
};

// Reports → Workload history (R22, PMP-55, backend reports-docs.md §6): past weeks of the allocations as they are now,
// the last 8 complete weeks by default, 26 at most, none after the current one (AC 27). The weeks are in the url.
// Headed like the other reports; under one line of numbers the Workload page's own table, its bars and colors, with a
// person's average and weeks over 100% under their name. On a desktop a long team scrolls inside the table.
const WorkloadHistoryView = ({ workspace, project, projectId, title }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const [tableRef, room] = useFillViewport();

  const params = workloadHistoryParams({ from, to });
  const invalid = validateWorkloadHistoryRange({ from, to });
  const state = useAsync((signal) => getWorkloadHistoryReport(projectId, params, signal), [projectId, JSON.stringify(params)], {
    enabled: !invalid,
    fallback: "Couldn't load workload history. Please try again.",
    messages: WORKLOAD_HISTORY_ERROR_MESSAGES,
  });
  // the last answer stays, dimmed, while other weeks load
  const report = useKeptData(state, String(projectId));
  useReloadOnFocus(state.reload);

  const today = report?.today;
  const preset = workloadHistoryPreset({ from, to }, today);

  const show = (range) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("from");
      next.delete("to");
      if (range) {
        next.set("from", range.from);
        next.set("to", range.to);
      }
      return next;
    });
  // the default is the server's own (no dates in the url, so it moves on every week)
  const showPreset = (weeks) => show(weeks === WORKLOAD_HISTORY_DEFAULT_WEEKS ? null : presetWorkloadHistoryRange(weeks, today));

  const own = report?.scope === "OWN";
  const table = report && !invalid ? historyTable(report) : null;
  const weeks = table ? (table.people[0]?.buckets.length ?? 0) : 0;

  const renderHistory = () => {
    if (invalid) {
      return (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={() => show(null)}>
              Show the last {WORKLOAD_HISTORY_DEFAULT_WEEKS} weeks
            </Button>
          }
        >
          {invalid}
        </Alert>
      );
    }
    if (!report) return <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={6} />;
    if (table.people.length === 0) {
      return (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center", ...reveal(0) }}>
          <Typography sx={{ color: "text.secondary" }}>No allocation history in this period.</Typography>
        </Paper>
      );
    }
    return (
      <Box aria-busy={state.loading} sx={{ opacity: state.loading ? 0.55 : 1, transition: hoverTransition("opacity") }}>
        <Box sx={reveal(0)}>
          <HistorySummary report={report} />
        </Box>
        <Box ref={tableRef} sx={{ mt: 2 }}>
          <Paper variant="outlined" sx={{ overflow: "hidden", ...reveal(1) }}>
            <WorkloadTable
              // other weeks start at their own latest one
              key={`${report.from}-${report.to}`}
              data={table}
              label={own ? "My workload history" : "Workload history per person"}
              // a person's own numbers are in the line above
              personText={own ? () => "" : historyPersonText}
              personHint={highestWeekText}
              emptyText={`Not allocated in ${weeks === 1 ? "this week" : `these ${weeks} weeks`}`}
              latestFirst
              maxHeight={room ? { md: `${room - NOTES_HEIGHT}px` } : undefined}
            />
          </Paper>
          <WorkloadNotes granularity="week" />
        </Box>
      </Box>
    );
  };

  return (
    <Box>
      <ReportHeader title={title} facts={table && `${workloadRangeLabel(report)} · from the allocations as they are now`}>
        <WeeksRange
          label={preset ? `Last ${preset} weeks` : workloadRangeLabel({ from, to })}
          preset={preset}
          from={from || report?.from}
          to={to || report?.to}
          today={today}
          onPreset={showPreset}
          onApply={show}
        />
        {/* the weeks from now on (AC 30) */}
        <Button component={RouterLink} to={workloadPath(workspace, project)} variant="outlined" color="inherit" sx={{ height: FILTER_HEIGHT }}>
          Workload
        </Button>
        {/* a Developer's file has only their own row, like the screen (the backend decides) */}
        <ExportButton
          onExport={(format) => exportProjectReport(project, "workload-history", format, params)}
          disabled={Boolean(invalid)}
          sx={{ height: FILTER_HEIGHT }}
        />
      </ReportHeader>
      <Box sx={{ mt: 3 }}>{renderHistory()}</Box>
    </Box>
  );
};

export default WorkloadHistoryView;
