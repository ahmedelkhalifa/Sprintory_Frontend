import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { getBurndown } from "../../api/burndownApi";
import { exportProjectReport } from "../../api/exportsApi";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { reveal } from "../../theme/motion";
import LoadState from "../general/LoadState";
import { segmentedSx } from "../general/segmentedSx";
import SprintState from "../tasks/SprintState";
import {
  DAY_OPTIONS,
  UNIT_OPTIONS,
  formatAmount,
  linkedOptions,
  loadOptions,
  saveOptions,
  sprintFactsText,
} from "../../utils/burndown";
import { projectTabPath } from "../../utils/project";
import { buildSprintSelectorOptions } from "../../utils/sprintReport";
import BurndownChart from "./BurndownChart";
import BurndownSummary from "./BurndownSummary";
import ExportButton from "./ExportButton";
import FilterSelect, { FILTER_HEIGHT } from "./FilterSelect";
import SprintPicker from "./SprintPicker";
import { useReloadOnFocus } from "./useReloadOnFocus";
import { useStartedSprints } from "./useStartedSprints";

// Reports → Burndown (Scrum only). Headed like the Sprint report: the sprint's name is the title and the picker, its
// state, dates and days left under it, what to count and the links on the right; then one line of numbers
// (BurndownSummary) over the chart.
const BurndownView = ({ workspace, project, projectId }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [saved, setSaved] = useState(loadOptions);
  const options = linkedOptions(searchParams, saved);

  const sprints = useStartedSprints(projectId);

  // the chosen sprint lives in the url, so "View burndown" can link to it
  const linkedId = searchParams.get("sprint");
  const defaultId = sprints.data?.[0] ? String(sprints.data[0].id) : null;
  const sprintId = linkedId ?? defaultId;

  const { unit, days } = options;
  const burndown = useAsync((signal) => getBurndown(sprintId, { unit, days }, signal), [sprintId, unit, days], {
    enabled: Boolean(sprintId),
    fallback: "Couldn't load the burndown. Please try again.",
    messages: { RESOURCE_NOT_FOUND: "Sprint not found" },
  });

  // the header stays in place while another unit or day count loads
  const data = useKeptData(burndown, String(sprintId ?? ""));

  useReloadOnFocus(sprints.reload, burndown.reload);

  // a linked sprint that doesn't exist falls back to the default one
  const linkedMissing = Boolean(linkedId) && burndown.errorCode === "RESOURCE_NOT_FOUND";
  useEffect(() => {
    if (!linkedMissing) return;
    setSearchParams(
      (params) => {
        params.delete("sprint");
        return params;
      },
      { replace: true },
    );
  }, [linkedMissing, setSearchParams]);

  const changeOption = (name, value) => {
    // what's on screen becomes the saved choice, and the link's values give way to it
    const next = { ...options, [name]: value };
    setSaved(next);
    saveOptions(next);
    setSearchParams(
      (params) => {
        params.delete("unit");
        params.delete("days");
        return params;
      },
      { replace: true },
    );
  };

  const changeSprint = (id) =>
    setSearchParams((params) => {
      params.set("sprint", id);
      return params;
    });

  // data stays during a reload, so the page doesn't blink on focus
  if (!sprints.data) {
    return <LoadState loading={!sprints.error} error={sprints.error} onRetry={sprints.reload} rows={6} />;
  }
  if (!sprintId) {
    return (
      <Typography sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>No sprint has started yet.</Typography>
    );
  }

  const sprint = sprints.data.find((item) => String(item.id) === String(sprintId));

  const renderBurndown = () => {
    if (burndown.errorCode === "CONFLICT") {
      return <Typography sx={{ color: "text.secondary" }}>Sprint has not started.</Typography>;
    }
    if (!data) {
      return <LoadState loading={!burndown.error} error={burndown.error} onRetry={burndown.reload} rows={6} />;
    }
    if (!data.hasDailyData) {
      return (
        <Box>
          <Typography>No daily data for this sprint</Typography>
          {data.summary.committed != null && (
            <Typography sx={{ color: "text.secondary" }}>Committed: {formatAmount(data.summary.committed)}</Typography>
          )}
        </Box>
      );
    }
    return (
      <Stack key={sprintId} spacing={2} sx={{ opacity: burndown.loading ? 0.65 : 1 }}>
        <Box sx={reveal(0)}>
          <BurndownSummary burndown={data} />
        </Box>
        <Box sx={reveal(1)}>
          <BurndownChart burndown={data} />
        </Box>
      </Stack>
    );
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 2 }}>
        <Box sx={{ minWidth: 0, flex: { xs: "1 1 100%", md: "1 1 360px" } }}>
          <SprintPicker
            report="Burndown"
            options={buildSprintSelectorOptions(sprints.data, sprints.data)}
            sprintId={sprintId}
            name={sprint?.name ?? "Sprint"}
            onChange={changeSprint}
          />
          {sprint && (
            <Box sx={{ mt: 0.5, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.25 }}>
              <SprintState status={sprint.status} />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {sprintFactsText(sprint, data)}
              </Typography>
            </Box>
          )}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          <ToggleButtonGroup
            exclusive
            value={unit}
            onChange={(_, value) => value && changeOption("unit", value)}
            aria-label="Count the work in"
            sx={segmentedSx(FILTER_HEIGHT)}
          >
            {UNIT_OPTIONS.map((option) => (
              <ToggleButton key={option.value} value={option.value}>
                {option.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <FilterSelect name="Days" value={days} options={DAY_OPTIONS} onChange={(value) => changeOption("days", value)} />
          <Button
            component={RouterLink}
            to={`${projectTabPath(workspace, project, "reports")}/sprint?sprintId=${sprintId}`}
            variant="outlined"
            color="inherit"
            sx={{ height: FILTER_HEIGHT }}
          >
            Sprint report
          </Button>
          <ExportButton
            onExport={(format) => exportProjectReport(project, "burndown", format, { sprintId, unit, days })}
            disabled={!data}
            sx={{ height: FILTER_HEIGHT }}
          />
        </Box>
      </Box>
      <Box sx={{ mt: 3 }}>{renderBurndown()}</Box>
    </Box>
  );
};

export default BurndownView;
