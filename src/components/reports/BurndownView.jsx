import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { getBurndown } from "../../api/burndownApi";
import ExportButton from "./ExportButton";
import { exportProjectReport } from "../../api/exportsApi";
import { useAsync } from "../../hooks/useAsync";
import { SPRINT_STATUS } from "../../constants/tasks";
import { reveal } from "../../theme/motion";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import {
  DAY_OPTIONS,
  UNIT_OPTIONS,
  formatAmount,
  loadOptions,
  saveOptions,
  unestimatedText,
} from "../../utils/burndown";
import BurndownChart from "./BurndownChart";
import BurndownSummary from "./BurndownSummary";
import { useReloadOnFocus } from "./useReloadOnFocus";
import { useStartedSprints } from "./useStartedSprints";

// no blue here: it's kept for primary actions
const STATUS = {
  ON_TRACK: { label: "On track", tone: "success.main" },
  AHEAD: { label: "Ahead", tone: "success.main" },
  BEHIND: { label: "Behind", tone: "error.main" },
};

const OptionSelect = ({ label, value, options, onChange }) => (
  <TextField select size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 200 }}>
    {options.map((option) => (
      <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
    ))}
  </TextField>
);

const BurndownView = ({ project, projectId }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState(loadOptions);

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
    const next = { ...options, [name]: value };
    setOptions(next);
    saveOptions(next);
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
  if (!sprintId) return <Typography color="text.secondary">No sprint has started yet.</Typography>;

  const sprintOptions = sprints.data.map((sprint) => ({
    value: String(sprint.id),
    label: sprint.status === "CANCELLED" ? `${sprint.name} (Cancelled)` : sprint.name,
  }));
  const data = burndown.data;
  const status = data?.sprintStatus === "ACTIVE" ? STATUS[data.status] : null;

  const renderBurndown = () => {
    if (burndown.errorCode === "CONFLICT") {
      return <Typography color="text.secondary">Sprint has not started.</Typography>;
    }
    if (!data) {
      return <LoadState loading={!burndown.error} error={burndown.error} onRetry={burndown.reload} rows={6} />;
    }
    if (!data.hasDailyData) {
      return (
        <Box>
          <Typography>No daily data for this sprint</Typography>
          {data.summary.committed != null && (
            <Typography color="text.secondary">Committed: {formatAmount(data.summary.committed)}</Typography>
          )}
        </Box>
      );
    }
    return (
      <Stack spacing={2}>
        <Box sx={reveal(0)}>
          <BurndownSummary summary={data.summary} />
        </Box>
        {data.unit === "POINTS" && data.summary.unestimatedTasks > 0 && (
          <Alert severity="info">{unestimatedText(data.summary.unestimatedTasks)}</Alert>
        )}
        <Box sx={reveal(1)}>
          <BurndownChart burndown={data} />
        </Box>
      </Stack>
    );
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <OptionSelect
          label="Sprint"
          value={sprintOptions.some((option) => option.value === sprintId) ? sprintId : ""}
          options={sprintOptions}
          onChange={changeSprint}
        />
        <OptionSelect label="Unit" value={unit} options={UNIT_OPTIONS} onChange={(value) => changeOption("unit", value)} />
        <OptionSelect label="Days" value={days} options={DAY_OPTIONS} onChange={(value) => changeOption("days", value)} />
        {status && <ToneChip label={status.label} tone={status.tone} />}
        {data?.sprintStatus === "CANCELLED" && (
          <ToneChip label={SPRINT_STATUS.CANCELLED.label} tone={SPRINT_STATUS.CANCELLED.tone} />
        )}
        <ExportButton
          onExport={(format) => exportProjectReport(project, "burndown", format, { sprintId, unit, days })}
          disabled={!sprintId || !data}
          sx={{ ml: "auto" }}
        />
      </Stack>
      {renderBurndown()}
    </Stack>
  );
};

export default BurndownView;
