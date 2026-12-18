import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Alert, Box, Button, Divider, Link, List, Stack, Typography } from "@mui/material";
import { FaSlack } from "react-icons/fa";
import ConfirmDialog from "../general/ConfirmDialog";
import LoadState from "../general/LoadState";
import SectionCard from "../general/SectionCard";
import SlackChannelRow from "./SlackChannelRow";
import { authorizeSlack, disconnectSlackChannel, getSlackSettings } from "../../api/slackApi";
import { useAsync } from "../../hooks/useAsync";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { PERMISSIONS } from "../../constants/projects";
import { can } from "../../utils/project";
import {
  MAX_SLACK_CHANNELS,
  SLACK_MESSAGES,
  SLACK_TEXTS,
  safeSlackUrl,
  saveSlackAttempt,
  withSlackChannel,
  withoutSlackChannel,
} from "../../utils/slack";
import { reveal } from "../../theme/motion";

const edge = { px: { xs: 2, sm: 3 } };

// Project settings > Integrations > Slack (slack-docs.md §7.1, §7.3): the connected channels with their switches, and
// Add to Slack, which says who will read the updates, then leaves for Slack and comes back through SlackCallbackPage.
// Buttons follow the response's `canManage`; everyone who can open the project sees the list. Without Slack on this
// server (`configured`) channels can still be edited and disconnected. `returnTo` is this section's url.
const SlackSettingsCard = ({ project, returnTo }) => {
  const location = useLocation();
  // location.key: opening the "needs reconnecting" notification while already here loads the list again
  const state = useAsync((signal) => getSlackSettings(project.id, signal), [project.id, location.key], {
    fallback: "Couldn't load the Slack settings.",
  });
  // the settings after a change made here, until a newer load replaces them
  const [changed, setChanged] = useState({ base: null, settings: null });
  const latest = ({ base, settings: edited }) => (base === state.data ? edited : state.data);
  const settings = latest(changed);
  const change = (update) => setChanged((prev) => ({ base: state.data, settings: update(latest(prev)) }));

  // how the trip to Slack ended, said once (SlackCallbackPage)
  const [notice, setNotice] = useState(() => location.state?.slackNotice ?? null);
  const [connecting, setConnecting] = useState(null); // { channel } to reconnect one, {} to add one
  const [disconnecting, setDisconnecting] = useState(null);
  const shownConnecting = useLatched(connecting);
  const shownDisconnecting = useLatched(disconnecting);
  const authorize = useSubmit(SLACK_MESSAGES);
  const disconnect = useSubmit(SLACK_MESSAGES);

  const leaveForSlack = async () => {
    const { ok, result } = await authorize.run(() => authorizeSlack(project.id));
    if (!ok) return;
    saveSlackAttempt(window.sessionStorage, { state: result.state, projectId: project.id, returnTo });
    // closed first: the browser's Back button can bring this page back exactly as it was left
    setConnecting(null);
    window.location.assign(result.authorizeUrl);
  };

  const confirmDisconnect = async () => {
    const { id } = disconnecting;
    const { ok, error } = await disconnect.run(() => disconnectSlackChannel(project.id, id));
    // 404: someone else already disconnected it
    if (!ok && error?.response?.status !== 404) return;
    setDisconnecting(null);
    disconnect.clearError();
    change((current) => withoutSlackChannel(current, id));
  };

  if (!settings) {
    return (
      <SectionCard title="Slack">
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={3} />
      </SectionCard>
    );
  }

  const { configured, canManage, channels } = settings;
  const slackPage = safeSlackUrl(shownDisconnecting?.configurationUrl);

  return (
    <SectionCard title="Slack" count={`${channels.length} of ${MAX_SLACK_CHANNELS}`}>
      <Box sx={reveal(0)}>
        <Stack spacing={1.5} sx={{ ...edge, py: 2 }}>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Post important updates of {project.name} to Slack, so the team sees them without opening Sprintory. Each channel
            has its own switches.
          </Typography>
          {notice && (
            <Alert severity={notice.severity} onClose={() => setNotice(null)}>
              {notice.text}
            </Alert>
          )}
          {!configured && <Alert severity="info">{SLACK_TEXTS.notConfigured}</Alert>}
          {!canManage && (
            <Alert severity="info">
              {can(project, PERMISSIONS.INTEGRATION_MANAGE)
                ? "This project is read-only, so its Slack channels can't be changed."
                : "Only the Project Manager or a workspace admin can change the Slack channels."}
            </Alert>
          )}
        </Stack>

        <Divider />
        {channels.length === 0 ? (
          <Typography variant="body2" sx={{ ...edge, py: 2, color: "text.secondary" }}>
            No channel connected yet.
          </Typography>
        ) : (
          <List disablePadding aria-label="Connected Slack channels" sx={!canManage ? { "& > li:last-of-type": { borderBottom: 0 } } : undefined}>
            {channels.map((channel) => (
              <SlackChannelRow
                key={channel.id}
                projectId={project.id}
                template={project.template}
                channel={channel}
                configured={configured}
                canManage={canManage}
                onChanged={(saved) => change((current) => withSlackChannel(current, saved))}
                onStale={state.reload}
                onReconnect={(target) => setConnecting({ channel: target })}
                onDisconnect={setDisconnecting}
              />
            ))}
          </List>
        )}

        {canManage && (
          <Stack spacing={1} sx={{ ...edge, py: 2, alignItems: "flex-start" }}>
            <Button variant="contained" startIcon={<FaSlack />} onClick={() => setConnecting({})} disabled={!configured}>
              Add to Slack
            </Button>
            {/* the button stays on at 5: choosing a connected channel again refreshes it */}
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {channels.length < MAX_SLACK_CHANNELS
                ? `Slack asks you to sign in and choose a channel, then brings you back here. Up to ${MAX_SLACK_CHANNELS} channels per project.`
                : `This project has all ${MAX_SLACK_CHANNELS} channels. Disconnect one to add another, or choose a connected one again to refresh it.`}
            </Typography>
          </Stack>
        )}
      </Box>

      {shownConnecting && (
        <ConfirmDialog
          open={Boolean(connecting)}
          tone="warning"
          title={shownConnecting.channel ? `Reconnect ${shownConnecting.channel.channelName}?` : "Add a Slack channel?"}
          message={
            <>
              {SLACK_TEXTS.audience}
              {shownConnecting.channel && (
                <Box component="span" sx={{ display: "block", mt: 1.5 }}>
                  In Slack, choose {shownConnecting.channel.channelName} in {shownConnecting.channel.teamName} again to keep
                  its switches.
                </Box>
              )}
            </>
          }
          confirmLabel="Continue to Slack"
          loading={authorize.submitting}
          error={authorize.error}
          onConfirm={leaveForSlack}
          onClose={() => {
            setConnecting(null);
            authorize.clearError();
          }}
        />
      )}
      {shownDisconnecting && (
        <ConfirmDialog
          open={Boolean(disconnecting)}
          tone="danger"
          title={`Disconnect ${shownDisconnecting.channelName}?`}
          message={
            <>
              New updates and files will no longer be sent there. Messages and files already in Slack stay. The Sprintory
              app stays installed in Slack
              {slackPage ? (
                <>
                  ; you can remove it{" "}
                  <Link href={slackPage} target="_blank" rel="noopener noreferrer">
                    in Slack
                  </Link>
                </>
              ) : null}
              .
            </>
          }
          confirmLabel="Disconnect"
          loading={disconnect.submitting}
          error={disconnect.error}
          onConfirm={confirmDisconnect}
          onClose={() => {
            setDisconnecting(null);
            disconnect.clearError();
          }}
        />
      )}
    </SectionCard>
  );
};

export default SlackSettingsCard;
