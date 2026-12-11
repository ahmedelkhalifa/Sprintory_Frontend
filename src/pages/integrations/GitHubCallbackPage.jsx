import { useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert, Box, Button, Chip, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Paper, Radio, Stack, Typography,
} from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import PageLayout from "../../components/layouts/PageLayout";
import LoadState from "../../components/general/LoadState";
import { authorizeGitHub, connectRepository, getGitHubSettings } from "../../api/integrationsApi";
import { getProject } from "../../api/projectsApi";
import { useSubmit } from "../../hooks/useSubmit";
import { errorMessage } from "../../utils/apiError";
import {
  GITHUB_TEXTS, clearConnectAttempt, newConnectState, readConnectAttempt, saveConnectAttempt, withState,
} from "../../utils/github";
import { reveal } from "../../theme/motion";

// a refusal of the connect itself that means "start again from GitHub" rather than "pick another one"
const START_AGAIN = ["INVALID_TOKEN", "BAD_REQUEST", "GITHUB_AUTHORIZATION_FAILED"];

// /integrations/github/callback (integrations-docs.md §7.2): GitHub sends the browser here after the Project Manager
// installed the app or signed in, with ?code=&state= (installation_id and setup_action are ignored: they can be
// forged, the backend asks GitHub itself). The state must match the one saved before leaving; then the code is
// exchanged once (3.2) for the repositories this GitHub user can see, one is picked and connected (3.3), and the page
// goes back to the project's Integrations section. Outside the workspace pages: the project comes from the saved
// attempt, never from the url.
const GitHubCallbackPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const started = useRef(false);
  // read once, before anything renders; the effect below uses it up
  const [attempt] = useState(() => readConnectAttempt(window.sessionStorage, params.get("state")));
  const [phase, setPhase] = useState(() => {
    if (!attempt) return { kind: "error", message: GITHUB_TEXTS.stateMismatch };
    if (params.get("error")) return { kind: "error", message: "GitHub sign-in was cancelled. Nothing was connected." };
    if (!params.get("code")) return { kind: "error", message: GITHUB_TEXTS.stateMismatch };
    return { kind: "loading" };
  }); // loading | error | pick
  const [chosen, setChosen] = useState(null);
  const connect = useSubmit();

  useEffect(() => {
    clearConnectAttempt(window.sessionStorage);
    // the code works once: StrictMode's second run must not send it again
    if (started.current || !attempt || phase.kind !== "loading") return;
    started.current = true;
    Promise.all([authorizeGitHub(attempt.projectId, params.get("code")), getProject(attempt.projectId).catch(() => null)])
      .then(([answer, project]) => setPhase({ kind: "pick", ...answer, project }))
      .catch((err) => setPhase({ kind: "error", message: errorMessage(err, "Couldn't reach GitHub. Try again.") }));
  }, [attempt, params, phase.kind]);

  // the app isn't installed anywhere this user can see: start again from the install page
  const install = async () => {
    const settings = await getGitHubSettings(attempt.projectId).catch(() => null);
    if (!settings?.installUrl) return navigate(attempt.returnTo);
    const state = newConnectState();
    saveConnectAttempt(window.sessionStorage, { state, projectId: attempt.projectId, returnTo: attempt.returnTo });
    window.location.assign(withState(settings.installUrl, state));
    return undefined;
  };

  const submit = async () => {
    const repository = phase.repositories.find((repo) => repo.repositoryId === chosen);
    const { ok, error } = await connect.run(() =>
      connectRepository(attempt.projectId, { connectToken: phase.connectToken, repositoryId: chosen }),
    );
    if (ok) navigate(attempt.returnTo, { replace: true, state: { githubConnected: repository?.fullName } });
    else if (START_AGAIN.includes(error?.response?.data?.code)) setPhase({ kind: "error", message: errorMessage(error) });
  };

  const back = attempt && (
    <Button component={RouterLink} to={attempt.returnTo} variant="outlined">
      Back to Integrations
    </Button>
  );

  return (
    <PageLayout>
      <Stack spacing={1} sx={{ mb: 3 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <GitHubIcon />
          <Typography component="h1" variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.04em" }}>
            Connect a GitHub repository
          </Typography>
        </Stack>
        {phase.project && (
          <Typography color="text.secondary">
            Pick the repository to connect to {phase.project.name} ({phase.project.key}).
          </Typography>
        )}
      </Stack>

      <Paper variant="outlined" sx={{ maxWidth: 720 }}>
        {phase.kind === "loading" && <LoadState loading rows={3} />}

        {phase.kind === "error" && (
          <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
            <Alert severity="error">{phase.message}</Alert>
            <Box>{back ?? <Button component={RouterLink} to="/" variant="outlined">Go to home</Button>}</Box>
          </Stack>
        )}

        {phase.kind === "pick" && phase.repositories.length === 0 && (
          <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 }, ...reveal(0) }}>
            <Alert severity="info">{GITHUB_TEXTS.noRepositories}</Alert>
            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<GitHubIcon />} onClick={install}>
                Install the GitHub App
              </Button>
              {back}
            </Stack>
          </Stack>
        )}

        {phase.kind === "pick" && phase.repositories.length > 0 && (
          <Box sx={reveal(0)}>
            <List disablePadding aria-label="Your repositories" role="radiogroup">
              {phase.repositories.map((repo) => (
                <ListItem key={repo.repositoryId} disablePadding divider>
                  <ListItemButton
                    role="radio"
                    aria-checked={chosen === repo.repositoryId}
                    disabled={repo.alreadyConnected || connect.submitting}
                    selected={chosen === repo.repositoryId}
                    onClick={() => setChosen(repo.repositoryId)}
                    sx={{ px: { xs: 2, sm: 3 } }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <Radio edge="start" checked={chosen === repo.repositoryId} tabIndex={-1} disableRipple slotProps={{ input: { "aria-hidden": true } }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={repo.fullName}
                      secondary={repo.alreadyConnected ? "Already connected to this project" : null}
                      slotProps={{ primary: { sx: { fontWeight: 600, overflowWrap: "anywhere" } } }}
                    />
                    <Chip size="small" variant="outlined" label={repo.private ? "Private" : "Public"} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
            <Stack spacing={1.5} sx={{ p: { xs: 2, sm: 3 } }}>
              {connect.error && <Alert severity="error">{connect.error}</Alert>}
              <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                {back}
                <Button variant="contained" disabled={chosen == null} loading={connect.submitting} onClick={submit}>
                  Connect repository
                </Button>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                The choice is valid for 10 minutes; after that, connect again from the project&apos;s settings.
              </Typography>
            </Stack>
          </Box>
        )}
      </Paper>
    </PageLayout>
  );
};

export default GitHubCallbackPage;
