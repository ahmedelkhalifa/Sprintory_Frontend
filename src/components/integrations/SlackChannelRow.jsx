import { useState } from "react";
import { Alert, Box, Button, FormControlLabel, Link, ListItem, Stack, Switch, Typography } from "@mui/material";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { FaSlack } from "react-icons/fa";
import ConfirmDialog from "../general/ConfirmDialog";
import ToneChip from "../general/ToneChip";
import { sendSlackTest, updateSlackSwitches } from "../../api/slackApi";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { formatDate } from "../../utils/format";
import {
  SLACK_FILE_SWITCH,
  SLACK_MESSAGES,
  SLACK_TEXTS,
  canTurnOnFileSync,
  fileSyncNotice,
  hasFileSync,
  needsReconnecting,
  safeSlackUrl,
  slackSwitchRequest,
  slackSwitchesFor,
} from "../../utils/slack";

// the page is out of date: the channel is gone, or the caller may no longer change it
const OUT_OF_DATE = [403, 404, 409];

// One connected Slack channel (slack-docs.md §7.3): where it posts and who connected it, its five event switches and
// file sync (each saves at once, one save at a time per channel; only turning file sync on asks first, §12.1), a test
// message, Reconnect while it is broken or takes no files, and Disconnect. Without `canManage` it only shows.
// `onChanged(channel)` gets the backend's new values, `onStale()` loads the settings again.
const SlackChannelRow = ({ projectId, template, channel, configured, canManage, onChanged, onStale, onReconnect, onDisconnect }) => {
  const [change, setChange] = useState(null); // the switch being saved, shown right away
  const [tested, setTested] = useState(false);
  const [askingFiles, setAskingFiles] = useState(null); // true while the file sync warning is open
  const shownAskingFiles = useLatched(askingFiles);
  const save = useSubmit(SLACK_MESSAGES);
  const shareFiles = useSubmit(SLACK_MESSAGES); // its own error: a refusal is said in the warning's window
  const test = useSubmit(SLACK_MESSAGES);
  const broken = needsReconnecting(channel);
  const slackPage = safeSlackUrl(channel.configurationUrl);
  const filesNotice = fileSyncNotice(channel);
  const shown = { ...channel, ...change };
  const switches = [...slackSwitchesFor(template), ...(hasFileSync(channel) ? [SLACK_FILE_SWITCH] : [])];
  const isFileSwitch = (field) => field === SLACK_FILE_SWITCH.field;

  const saveSwitch = async (submit, values) => {
    const { ok, result, error } = await submit.run(() =>
      updateSlackSwitches(projectId, channel.id, slackSwitchRequest(channel, values)),
    );
    if (ok) onChanged(result);
    else if (OUT_OF_DATE.includes(error?.response?.status)) onStale();
    return ok;
  };

  const flip = async (field, value) => {
    // files in Slack can't be taken back, so nothing is sent before the warning is confirmed
    if (isFileSwitch(field) && value) {
      setAskingFiles(true);
      return;
    }
    setChange({ [field]: value });
    await saveSwitch(save, { [field]: value });
    // saved: the new values are in `channel` now; refused: back to the last confirmed ones
    setChange(null);
  };

  const confirmFiles = async () => {
    if (await saveSwitch(shareFiles, { [SLACK_FILE_SWITCH.field]: true })) setAskingFiles(null);
  };

  const sendTest = async () => {
    setTested(false);
    const { ok } = await test.run(() => sendSlackTest(projectId, channel.id));
    setTested(ok);
    // a failed test can be how the backend finds out that the connection is broken
    if (!ok) onStale();
  };

  const reconnect = canManage && (
    <Button color="inherit" size="small" onClick={() => onReconnect(channel)} disabled={!configured}>
      Reconnect
    </Button>
  );

  return (
    <ListItem divider sx={{ display: "block", px: { xs: 2, sm: 3 }, py: 2 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
            {/* one block, so a long name wraps beside its icon and only the state goes under it */}
            <Stack direction="row" spacing={1} sx={{ minWidth: 0 }}>
              <Box component={FaSlack} aria-hidden sx={{ flexShrink: 0, mt: "1px", fontSize: 18, color: "text.secondary" }} />
              <Typography variant="body2" component="h3" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                {channel.channelName}
              </Typography>
            </Stack>
            <ToneChip tag label={broken ? "Needs reconnecting" : "Connected"} tone={broken ? "warning.main" : "success.main"} />
          </Stack>
          <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "text.secondary", overflowWrap: "anywhere" }}>
            {channel.teamName} · Connected {channel.connectedByName ? `by ${channel.connectedByName} ` : ""}on{" "}
            {formatDate(channel.connectedAt)}
            {slackPage && (
              <>
                {" · "}
                <Link href={slackPage} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ whiteSpace: "nowrap" }}>
                  Manage in Slack <OpenInNewIcon sx={{ fontSize: 12, verticalAlign: "-1px" }} />
                </Link>
              </>
            )}
          </Typography>
        </Box>
        {canManage && (
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: "flex-start" }}>
            {!broken && (
              <Button size="small" variant="outlined" onClick={sendTest} loading={test.submitting} disabled={!configured}>
                Send test message
              </Button>
            )}
            <Button size="small" color="error" startIcon={<LinkOffIcon />} onClick={() => onDisconnect(channel)}>
              Disconnect
            </Button>
          </Stack>
        )}
      </Stack>

      {broken && (
        <Alert severity="warning" sx={{ mt: 1.5 }} action={reconnect}>
          Slack stopped accepting messages for this channel, so nothing is sent there.
        </Alert>
      )}
      {tested && (
        <Alert severity="success" sx={{ mt: 1.5 }} onClose={() => setTested(false)}>
          Test message sent to {channel.channelName}.{channel.fileSync && " It only checks messages, not file synchronization."}
        </Alert>
      )}
      {/* a test that found the connection broken: the warning above says it */}
      {test.error && !broken && (
        <Alert severity="error" sx={{ mt: 1.5 }} onClose={test.clearError}>
          {test.error}
        </Alert>
      )}

      <Box
        role="group"
        aria-label={`Updates posted to ${channel.channelName}`}
        aria-busy={save.submitting}
        sx={{ mt: 1.5, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" }, columnGap: 3, rowGap: 1 }}
      >
        {switches.map(({ field, label, description }) => (
          <FormControlLabel
            key={field}
            control={
              <Switch
                size="small"
                checked={Boolean(shown[field])}
                onChange={(event) => flip(field, event.target.checked)}
                // file sync that is on can always be turned off
                disabled={
                  !canManage ||
                  save.submitting ||
                  (isFileSwitch(field) && !channel.fileSync && !canTurnOnFileSync(channel, configured))
                }
                slotProps={{ input: { "aria-label": label, "aria-describedby": `slack-${channel.id}-${field}` } }}
              />
            }
            label={
              <>
                <Typography variant="body2" component="span" sx={{ display: "block", color: "text.primary" }}>
                  {label}
                </Typography>
                <Typography
                  id={`slack-${channel.id}-${field}`}
                  variant="caption"
                  component="span"
                  sx={{ display: "block", color: "text.secondary" }}
                >
                  {description}
                </Typography>
              </>
            }
            // the switch has its own 7px of padding: its track starts where the text above does
            sx={{ m: 0, ml: "-7px", gap: 0.5, alignItems: "flex-start" }}
          />
        ))}
      </Box>
      {/* someone who can only look needs no steps to turn it on */}
      {filesNotice && (canManage || channel.fileSync) && (
        <Alert severity={filesNotice.severity} sx={{ mt: 1.5 }} action={reconnect}>
          {filesNotice.text}
        </Alert>
      )}
      {save.error && (
        <Alert severity="error" sx={{ mt: 1.5 }} onClose={save.clearError}>
          {save.error}
        </Alert>
      )}

      {shownAskingFiles && (
        <ConfirmDialog
          open={Boolean(askingFiles)}
          tone="warning"
          title={`Share new project files in ${channel.channelName}?`}
          message={SLACK_TEXTS.fileSyncWarning}
          confirmLabel="Share new files"
          loading={shareFiles.submitting}
          error={shareFiles.error}
          onConfirm={confirmFiles}
          onClose={() => {
            setAskingFiles(null);
            shareFiles.clearError();
          }}
        />
      )}
    </ListItem>
  );
};

export default SlackChannelRow;
