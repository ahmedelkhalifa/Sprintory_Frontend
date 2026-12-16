import { useState } from "react";
import { useLocation } from "react-router-dom";
import {
  Alert, Box, Button, Divider, FormControlLabel, Link, List, ListItem, ListItemText, Stack, Switch, Typography,
} from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import LinkOffIcon from "@mui/icons-material/LinkOff";
import ConfirmDialog from "../general/ConfirmDialog";
import LoadState from "../general/LoadState";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import { disconnectRepository, getGitHubSettings, updateGitHubSettings } from "../../api/integrationsApi";
import { useAsync } from "../../hooks/useAsync";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { formatDate } from "../../utils/format";
import {
  GITHUB_TEXTS,
  MAX_REPOSITORIES,
  activeConnections,
  connectedText,
  canConnectMore,
  disconnectMessage,
  newConnectState,
  pastConnections,
  safeGitHubUrl,
  saveConnectAttempt,
  withState,
} from "../../utils/github";
import { reveal } from "../../theme/motion";

const edge = { px: { xs: 2, sm: 3 } };

// one connected repository: its name (a link to GitHub), who connected it and when; Disconnect for managers.
// A disconnected one is greyed with "Repository disconnected" and its date
const ConnectionRow = ({ connection, canManage, onDisconnect }) => {
  const url = safeGitHubUrl(connection.url);
  const past = Boolean(connection.disconnectedAt);
  const by = connection.connectedBy?.name;
  const secondary = past
    ? `${GITHUB_TEXTS.disconnected} on ${formatDate(connection.disconnectedAt)}`
    : `Connected ${by ? `by ${by} ` : ""}on ${formatDate(connection.connectedAt)}`;
  return (
    <ListItem divider sx={{ ...edge, gap: 2, opacity: past ? 0.6 : 1 }}>
      <GitHubIcon fontSize="small" sx={{ color: "text.secondary" }} />
      <ListItemText
        primary={
          url ? (
            <Link href={url} target="_blank" rel="noopener noreferrer" underline="hover" color="text.primary" sx={{ fontWeight: 600 }}>
              {connection.fullName}
            </Link>
          ) : (
            connection.fullName
          )
        }
        secondary={secondary}
        slotProps={{ primary: { variant: "body2", sx: { fontWeight: 600, overflowWrap: "anywhere" } } }}
        sx={{ my: 0, minWidth: 0 }}
      />
      {past ? (
        <ToneChip label={GITHUB_TEXTS.disconnected} tag />
      ) : (
        canManage && (
          <Button size="small" color="error" startIcon={<LinkOffIcon />} onClick={() => onDisconnect(connection)}>
            Disconnect
          </Button>
        )
      )}
    </ListItem>
  );
};

// Project settings > Integrations > GitHub (integrations-docs.md §7.1): the connected repositories, Connect GitHub
// (two ways in, both via GitHub with a `state` we check on the way back) while fewer than 5 are active, the
// auto-move switch, and the disconnected ones. Every button follows the response's `canManage` (INTEGRATION_MANAGE
// and a writable project); everyone who can open the project sees the list. `returnTo` is this section's url.
const GitHubSettingsCard = ({ project, returnTo }) => {
  const state = useAsync((signal) => getGitHubSettings(project.id, signal), [project.id], {
    fallback: "Couldn't load the GitHub settings.",
  });
  const [saved, setSaved] = useState(null); // the settings after a switch
  const [disconnecting, setDisconnecting] = useState(null);
  const shownDisconnecting = useLatched(disconnecting);
  const toggle = useSubmit();
  const disconnect = useSubmit();
  const settings = saved ?? state.data;
  // the repositories just connected on the GitHub callback page (a name, or several), said once
  const location = useLocation();
  const [justConnected, setJustConnected] = useState(() => location.state?.githubConnected ?? null);

  const connect = (url) => {
    const nonce = newConnectState();
    saveConnectAttempt(window.sessionStorage, { state: nonce, projectId: project.id, returnTo });
    window.location.assign(withState(url, nonce));
  };

  // one switch at a time: `change` is { autoMove } or { branchCommits }, sent alone
  const switchSetting = async (change) => {
    const { ok, result, error } = await toggle.run(() => updateGitHubSettings(project.id, change));
    if (ok) setSaved(result);
    // a refusal that means the page is out of date (read-only now, no longer allowed): load it again
    else if ([403, 409].includes(error?.response?.status)) {
      setSaved(null);
      state.reload();
    }
  };

  const confirmDisconnect = async () => {
    const { ok, error } = await disconnect.run(() => disconnectRepository(project.id, disconnecting.id));
    if (!ok && ![404, 409].includes(error?.response?.status)) return;
    setDisconnecting(null);
    setSaved(null);
    state.reload();
  };

  if (!settings) {
    return (
      <SectionCard title="GitHub">
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={3} />
      </SectionCard>
    );
  }

  if (!settings.configured) {
    return (
      <SectionCard title="GitHub">
        <Box sx={{ ...edge, py: 2.5 }}>
          <Alert severity="info">{GITHUB_TEXTS.notConfigured}</Alert>
        </Box>
      </SectionCard>
    );
  }

  const active = activeConnections(settings.connections);
  const past = pastConnections(settings.connections);
  const { canManage } = settings;

  return (
    <SectionCard title="GitHub" count={active.length}>
      <Box sx={reveal(0)}>
        <Typography variant="body2" color="text.secondary" sx={{ ...edge, pt: 2, pb: 1.5 }}>
          Branches, commits and pull requests that mention a task key, such as {project.key}-12, appear on that task.
          Nothing from before a repository was connected is imported.
        </Typography>

        {justConnected && (
          <Box sx={{ ...edge, pb: 1.5 }}>
            <Alert severity="success" onClose={() => setJustConnected(null)}>
              {connectedText(justConnected)} New branches, commits and pull requests that mention a task key will appear
              on that task.
            </Alert>
          </Box>
        )}

        {!canManage && (
          <Box sx={{ ...edge, pb: 1.5 }}>
            <Alert severity="info">
              Only the Project Manager or a workspace admin can connect repositories, and not while the project is
              completed or archived.
            </Alert>
          </Box>
        )}

        <Divider />
        {active.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ ...edge, py: 2 }}>
            No repository connected yet.
          </Typography>
        ) : (
          <List disablePadding aria-label="Connected repositories">
            {active.map((connection) => (
              <ConnectionRow key={connection.id} connection={connection} canManage={canManage} onDisconnect={setDisconnecting} />
            ))}
          </List>
        )}

        {canManage && (
          <Box sx={{ ...edge, py: 2 }}>
            {canConnectMore(settings.connections) ? (
              <Stack spacing={1}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Connect GitHub
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button variant="contained" startIcon={<GitHubIcon />} onClick={() => connect(settings.installUrl)} disabled={!settings.installUrl}>
                    Install the GitHub App
                  </Button>
                  <Button variant="outlined" onClick={() => connect(settings.authorizeUrl)} disabled={!settings.authorizeUrl}>
                    I already installed it
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  GitHub asks you to sign in and choose repositories, then brings you back here to pick one. Up to{" "}
                  {MAX_REPOSITORIES} repositories per project.
                </Typography>
              </Stack>
            ) : (
              <Alert severity="info">A project can have at most {MAX_REPOSITORIES} connected repositories. Disconnect one to add another.</Alert>
            )}
          </Box>
        )}

        <Divider />
        <Box sx={{ ...edge, py: 1.5 }}>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(settings.autoMove)}
                onChange={(event) => switchSetting({ autoMove: event.target.checked })}
                disabled={!canManage || toggle.submitting}
              />
            }
            label={GITHUB_TEXTS.autoMove}
          />
          <Typography variant="caption" component="p" sx={{ mt: 0.25, color: "text.secondary" }}>
            Tasks with open subtasks or open blockers, subtasks and tasks already done are never moved.
          </Typography>
          <FormControlLabel
            sx={{ mt: 1.5 }}
            control={
              <Switch
                checked={Boolean(settings.branchCommits)}
                onChange={(event) => switchSetting({ branchCommits: event.target.checked })}
                disabled={!canManage || toggle.submitting}
              />
            }
            label={GITHUB_TEXTS.branchCommits}
          />
          <Typography variant="caption" component="p" sx={{ mt: 0.25, color: "text.secondary" }}>
            A commit pushed to a branch named after a task is linked to that task. Off by default.
          </Typography>
          {toggle.error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {toggle.error}
            </Alert>
          )}
        </Box>

        {past.length > 0 && (
          <>
            <Divider />
            <Typography variant="overline" color="text.secondary" component="h3" sx={{ ...edge, display: "block", pt: 1.5 }}>
              Disconnected
            </Typography>
            <List disablePadding aria-label="Disconnected repositories" sx={{ "& > li:last-of-type": { borderBottom: 0 } }}>
              {past.map((connection) => (
                <ConnectionRow key={connection.id} connection={connection} canManage={false} />
              ))}
            </List>
          </>
        )}
      </Box>

      {shownDisconnecting && (
        <ConfirmDialog
          open={Boolean(disconnecting)}
          tone="danger"
          title="Disconnect repository?"
          message={disconnectMessage(shownDisconnecting)}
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

export default GitHubSettingsCard;
