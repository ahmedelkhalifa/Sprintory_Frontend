import { useState } from "react";
import { Alert, Box, Button, FormControlLabel, LinearProgress, Stack, Switch, TextField, Typography } from "@mui/material";
import { getAssistantSettings, getAssistantUsage, updateAssistantSettings } from "../../api/assistantApi";
import { useAsync } from "../../hooks/useAsync";
import { useSubmit } from "../../hooks/useSubmit";
import {
  assistantNotices, barValue, formatTokens, limitChanged, limitFieldText, monthLabel, parseLimit, settingsRequest,
  usageTone, usedPercent,
} from "../../utils/assistant";
import LoadState from "../general/LoadState";
import AssistantUsageTable from "./AssistantUsageTable";

// the VALIDATION_ERROR of a limit above the maximum carries its own sentence: show it, not the generic one
const SAVE_MESSAGES = { VALIDATION_ERROR: null };

// Workspace settings -> Assistant (admins only, ai-docs.md §11.8, §11.10): the on / off switch, the monthly token
// limit an admin may only lower, this month's usage against it and the usage by project and by user.
// `archived` makes it read-only (the backend answers 409 WORKSPACE_ARCHIVED to a change)
const AssistantSection = ({ workspaceId, archived = false }) => {
  const state = useAsync(
    async (signal) => {
      const [settings, usage] = await Promise.all([
        getAssistantSettings(workspaceId, signal),
        getAssistantUsage(workspaceId, signal),
      ]);
      return { settings, usage };
    },
    [workspaceId],
    { fallback: "Couldn't load the assistant settings." },
  );
  const submit = useSubmit(SAVE_MESSAGES);

  // the saved settings, as the PUT answered them, until the reload brings the same numbers: tied to the loaded
  // data, so a newer load always wins. `text` is the limit field, `null` until it is edited
  const [saved, setSaved] = useState(null);
  const [text, setText] = useState(null);
  const [fieldError, setFieldError] = useState("");

  const loaded = state.data;
  const settings = saved && saved.for === loaded ? saved.settings : loaded?.settings;
  const usage = loaded?.usage;

  const save = async (enabled, limit) => {
    setFieldError("");
    const result = await submit.run(() => updateAssistantSettings(workspaceId, settingsRequest(enabled, limit)));
    if (!result.ok) {
      const message = result.error?.response?.data?.fieldErrors?.monthlyTokenLimit;
      if (message) setFieldError(message);
      return;
    }
    setSaved({ for: loaded, settings: result.result });
    setText(null);
    state.reload();
  };

  const toggle = (event) => save(event.target.checked, settings.monthlyTokenLimit);

  const fieldText = text ?? limitFieldText(settings);
  const saveLimit = () => {
    const { value, error } = parseLimit(fieldText, settings.maximumLimit);
    if (error) return setFieldError(error);
    return save(settings.enabled, value);
  };

  const readOnly = archived || submit.submitting;

  return (
    <LoadState
      loading={state.loading && !loaded}
      error={state.error}
      onRetry={state.reload}
      rows={3}
      avatar={false}
      px={0}
    >
      {settings && (
        <Box>
          <Stack spacing={1} sx={{ mb: 1.5 }}>
            {assistantNotices(settings).map((notice) => (
              <Alert key={notice.key} severity={notice.severity}>{notice.text}</Alert>
            ))}
            {submit.error && !fieldError && <Alert severity="error" onClose={submit.clearError}>{submit.error}</Alert>}
          </Stack>

          <FormControlLabel
            control={<Switch checked={settings.enabled} onChange={toggle} disabled={readOnly} />}
            label={settings.enabled ? "Assistant is on" : "Assistant is off"}
          />
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
            {settings.enabled
              ? "Project members can ask questions about their project. Questions and the project's data they need are sent to the AI provider."
              : "Every new question is refused. Insights keep working."}
          </Typography>

          <Typography sx={{ fontWeight: 600, mb: 1 }}>Monthly token limit</Typography>
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
            <TextField
              size="small"
              fullWidth
              value={fieldText}
              disabled={readOnly}
              placeholder={String(settings.maximumLimit)}
              error={Boolean(fieldError)}
              helperText={fieldError || `Empty uses the maximum, ${formatTokens(settings.maximumLimit)} tokens. You can only lower it.`}
              onChange={(event) => {
                setText(event.target.value);
                setFieldError("");
              }}
              onKeyDown={(event) => event.key === "Enter" && limitChanged(fieldText, settings) && saveLimit()}
              slotProps={{ htmlInput: { inputMode: "numeric", "aria-label": "Monthly token limit" } }}
            />
            <Button variant="contained" onClick={saveLimit} disabled={readOnly || !limitChanged(fieldText, settings)} sx={{ flexShrink: 0 }}>
              Save
            </Button>
          </Box>
          {archived && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Restore the workspace to change the assistant settings.
            </Typography>
          )}

          <Typography sx={{ fontWeight: 600, mt: 3 }}>Usage in {monthLabel(settings.month)}</Typography>
          <LinearProgress
            variant="determinate"
            value={barValue(settings.usedTokens, settings.effectiveLimit)}
            color={usageTone(settings.usedTokens, settings.effectiveLimit)}
            aria-label="Tokens used this month"
            sx={{ height: 8, mt: 1 }}
          />
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.75 }}>
            {formatTokens(settings.usedTokens)} of {formatTokens(settings.effectiveLimit)} tokens ·{" "}
            {usedPercent(settings.usedTokens, settings.effectiveLimit)}%
          </Typography>

          {usage && (
            <>
              <AssistantUsageTable
                title="By project"
                nameLabel="Project"
                rows={usage.byProject}
                idOf={(row) => row.projectId}
                nameOf={(row) => row.projectName}
              />
              <AssistantUsageTable
                title="By user"
                nameLabel="User"
                rows={usage.byUser}
                idOf={(row) => row.userId}
                nameOf={(row) => row.name}
              />
            </>
          )}
        </Box>
      )}
    </LoadState>
  );
};

export default AssistantSection;
