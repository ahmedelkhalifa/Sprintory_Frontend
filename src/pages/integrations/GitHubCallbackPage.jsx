import { useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert, Box, Breadcrumbs, Button, Checkbox, Link, List, ListItem, ListItemButton, Paper, Stack, Typography,
} from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import PageLayout from "../../components/layouts/PageLayout";
import LoadState from "../../components/general/LoadState";
import { authorizeGitHub, connectRepository, getGitHubSettings } from "../../api/integrationsApi";
import { getProject } from "../../api/projectsApi";
import { errorMessage } from "../../utils/apiError";
import {
  GITHUB_TEXTS, MAX_REPOSITORIES, clearConnectAttempt, connectAll, connectRoom, newConnectState, readConnectAttempt, repositoryList,
  saveConnectAttempt, withState,
} from "../../utils/github";
import { useWorkspaces } from "../../context/WorkspaceContext";
import { CARD_RADIUS } from "../../theme/layout";
import { hoverTransition, reveal } from "../../theme/motion";
import { projectPath } from "../../utils/project";

// a refusal of the connect itself that means "start again from GitHub" rather than "pick another one"
const START_AGAIN = ["INVALID_TOKEN", "BAD_REQUEST", "GITHUB_AUTHORIZATION_FAILED"];

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const ROW_PX = { xs: 2, sm: 3 };
const CRUMB_SX = { color: "text.secondary", transition: hoverTransition("color"), "&:hover": { color: "text.primary" } };

// "ahmed/sprintory-web" → ["ahmed", "sprintory-web"], so the owner can be quieter than the name
const splitName = (fullName = "") => {
  const at = fullName.indexOf("/");
  return at > 0 ? [fullName.slice(0, at), fullName.slice(at + 1)] : ["", fullName];
};

// /integrations/github/callback (integrations-docs.md §7.2): GitHub sends the browser here after the Project Manager
// installed the app or signed in, with ?code=&state= (installation_id and setup_action are ignored: they can be
// forged, the backend asks GitHub itself). The state must match the one saved before leaving; then the code is
// exchanged once (3.2) for the repositories this GitHub user can see; several can be picked, up to what the project's
// limit leaves (`connectRoom`), and they are connected one after another with the same token (3.3, `connectAll`).
// When all of them went through the page goes back to the project's Integrations section; otherwise it stays and says
// which ones didn't, and the connected ones are marked as such. Outside the workspace pages: the project comes from the saved
// attempt, never from the url.
const GitHubCallbackPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { workspaces = [] } = useWorkspaces();
  const started = useRef(false);
  // read once, before anything renders; the effect below uses it up
  const [attempt] = useState(() => readConnectAttempt(window.sessionStorage, params.get("state")));
  const [phase, setPhase] = useState(() => {
    if (!attempt) return { kind: "error", message: GITHUB_TEXTS.stateMismatch };
    if (params.get("error")) return { kind: "error", message: "GitHub sign-in was cancelled. Nothing was connected." };
    if (!params.get("code")) return { kind: "error", message: GITHUB_TEXTS.stateMismatch };
    return { kind: "loading" };
  }); // loading | error | pick
  const [chosen, setChosen] = useState([]); // repositoryIds, in the list's order
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState(null); // { connected: [names], failed: [{ name, message }], skipped: [names] }

  useEffect(() => {
    clearConnectAttempt(window.sessionStorage);
    // the code works once: StrictMode's second run must not send it again
    if (started.current || !attempt || phase.kind !== "loading") return;
    started.current = true;
    Promise.all([
      authorizeGitHub(attempt.projectId, params.get("code")),
      getProject(attempt.projectId).catch(() => null),
      // only for how many more fit; without it the backend's limit still holds
      getGitHubSettings(attempt.projectId).catch(() => null),
    ])
      .then(([answer, project, settings]) => setPhase({ kind: "pick", ...answer, project, room: connectRoom(settings) }))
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

  const nameOf = (id) => phase.repositories.find((repo) => repo.repositoryId === id)?.fullName ?? String(id);
  const open = phase.kind === "pick" ? phase.repositories.filter((repo) => !repo.alreadyConnected) : [];
  // how many can still be ticked: the project's room, or every open one when it isn't known
  const room = phase.room ?? open.length;
  const full = chosen.length >= room;

  const toggle = (id) => {
    setOutcome(null);
    setChosen((list) =>
      list.includes(id)
        ? list.filter((item) => item !== id)
        : phase.repositories.map((repo) => repo.repositoryId).filter((item) => item === id || list.includes(item)),
    );
  };

  const submit = async () => {
    setSubmitting(true);
    const result = await connectAll(
      chosen,
      (repositoryId) => connectRepository(attempt.projectId, { connectToken: phase.connectToken, repositoryId }),
      (err) => errorMessage(err, "Couldn't connect it. Try again."),
    );
    setSubmitting(false);
    const connected = result.connected.map(nameOf);
    if (result.failed.length === 0) {
      navigate(attempt.returnTo, { replace: true, state: { githubConnected: connected } });
      return;
    }
    // the token or the GitHub choice is no longer good: nothing more can be connected from here
    if (START_AGAIN.includes(result.stop)) {
      const done = connected.length ? `${repositoryList(connected)} ${connected.length === 1 ? "was" : "were"} connected. ` : "";
      setPhase({ kind: "error", message: `${done}${result.failed[result.failed.length - 1].message}` });
      return;
    }
    // stay: the connected ones are now marked, the others stay ticked to try again
    setPhase((prev) => ({
      ...prev,
      room: prev.room == null ? null : Math.max(0, prev.room - result.connected.length),
      repositories: prev.repositories.map((repo) =>
        result.connected.includes(repo.repositoryId) ? { ...repo, alreadyConnected: true } : repo,
      ),
    }));
    setChosen((list) => list.filter((id) => !result.connected.includes(id)));
    setOutcome({
      connected,
      failed: result.failed.map(({ id, message }) => ({ name: nameOf(id), message })),
      skipped: result.skipped.map(nameOf),
    });
  };

  const back = attempt && (
    <Button component={RouterLink} to={attempt.returnTo} variant="outlined">
      Back to Integrations
    </Button>
  );

  // where the project is: its overview and Integrations, once it has loaded
  const project = phase.project;
  const workspace = project && (workspaces.find((item) => item.id === project.workspaceId) ?? { slug: String(project.workspaceId) });
  const status = phase.room === 0
    ? `This project already has ${MAX_REPOSITORIES} connected repositories.`
    : phase.room != null && phase.room < open.length
      ? `${plural(phase.room, "more", "more")} can be connected`
      : "";
  const footerText = [chosen.length === 0 ? "None selected" : `${chosen.length} selected`, status].filter(Boolean).join(" · ");

  return (
    <PageLayout>
      <Box sx={{ maxWidth: 720 }}>
        <Box sx={{ mb: 3 }}>
          {project && (
            <Breadcrumbs aria-label="Breadcrumb" sx={{ mb: 1, fontSize: 13, "& .MuiBreadcrumbs-separator": { mx: 0.75, color: "text.disabled" } }}>
              <Link component={RouterLink} to={projectPath(workspace, project)} underline="none" sx={CRUMB_SX}>
                {project.name}
              </Link>
              <Link component={RouterLink} to={attempt.returnTo} underline="none" sx={CRUMB_SX}>
                Integrations
              </Link>
            </Breadcrumbs>
          )}
          <Typography component="h1" variant="h4">
            Connect GitHub repositories
          </Typography>
          {phase.kind === "pick" && phase.repositories.length > 0 && (
            <Typography variant="body2" sx={{ mt: 0.75, color: "text.secondary" }}>
              Pick the repositories to connect to {project?.name ?? "the project"}
              {project?.key ? ` (${project.key})` : ""}. Branches, commits and pull requests that mention a task key will
              show on that task. The choice is valid for 10 minutes.
            </Typography>
          )}
        </Box>

        {phase.kind === "loading" && (
          <Paper variant="outlined" sx={{ overflow: "hidden" }}>
            <LoadState loading rows={4} />
          </Paper>
        )}

        {phase.kind === "error" && (
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, ...reveal(0) }}>
            <Alert severity="error">{phase.message}</Alert>
            <Box sx={{ mt: 2 }}>{back ?? <Button component={RouterLink} to="/" variant="outlined">Go to home</Button>}</Box>
          </Paper>
        )}

        {phase.kind === "pick" && phase.repositories.length === 0 && (
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, ...reveal(0) }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {GITHUB_TEXTS.noRepositories}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: "wrap", rowGap: 1 }}>
              <Button variant="contained" startIcon={<GitHubIcon />} onClick={install}>
                Install the GitHub App
              </Button>
              {back}
            </Stack>
          </Paper>
        )}

        {phase.kind === "pick" && phase.repositories.length > 0 && (
          // no overflow: hidden here, or the footer couldn't stick to the bottom of the screen
          <Paper variant="outlined" sx={reveal(0)}>
            <Typography
              variant="caption"
              component="p"
              sx={{ px: ROW_PX, py: 1.25, color: "text.secondary", borderBottom: 1, borderColor: "divider" }}
            >
              {plural(phase.repositories.length, "repository", "repositories")} the Sprintory app can see on your GitHub
            </Typography>
            <List disablePadding aria-label="Your repositories">
              {phase.repositories.map((repo, index) => {
                const checked = chosen.includes(repo.repositoryId);
                const [owner, name] = splitName(repo.fullName);
                return (
                  // the last row's line is the footer's own
                  <ListItem key={repo.repositoryId} disablePadding divider={index < phase.repositories.length - 1}>
                    <ListItemButton
                      role="checkbox"
                      aria-checked={checked || repo.alreadyConnected}
                      disabled={repo.alreadyConnected || submitting || (!checked && full)}
                      onClick={() => toggle(repo.repositoryId)}
                      sx={{ px: ROW_PX, py: 0.75, gap: 1.5 }}
                    >
                      <Checkbox
                        edge="start"
                        checked={checked || repo.alreadyConnected}
                        tabIndex={-1}
                        disableRipple
                        slotProps={{ input: { "aria-hidden": true } }}
                        sx={{ mr: -0.5 }}
                      />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {owner && (
                            <Box component="span" sx={{ color: "text.secondary" }}>
                              {owner} /{" "}
                            </Box>
                          )}
                          <Box component="span" sx={{ fontWeight: 500 }}>
                            {name}
                          </Box>
                        </Typography>
                        {repo.alreadyConnected && (
                          <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                            Already connected
                          </Typography>
                        )}
                      </Box>
                      <Typography variant="caption" sx={{ color: "text.secondary", flexShrink: 0 }}>
                        {repo.private ? "Private" : "Public"}
                      </Typography>
                    </ListItemButton>
                  </ListItem>
                );
              })}
            </List>

            {outcome && (
              <Alert severity={outcome.connected.length ? "warning" : "error"} sx={{ mx: ROW_PX, mt: 2 }}>
                {outcome.connected.length > 0 && (
                  <Box component="p" sx={{ m: 0, mb: 0.5 }}>
                    Connected: {repositoryList(outcome.connected)}.
                  </Box>
                )}
                {outcome.failed.map(({ name, message }) => (
                  <Box component="p" key={name} sx={{ m: 0, overflowWrap: "anywhere" }}>
                    Not connected: {name}. {message}
                  </Box>
                ))}
                {outcome.skipped.length > 0 && (
                  <Box component="p" sx={{ m: 0, overflowWrap: "anywhere" }}>
                    Not tried: {repositoryList(outcome.skipped)}.
                  </Box>
                )}
              </Alert>
            )}

            {/* stays in view while a long list scrolls */}
            <Box
              sx={{
                position: "sticky",
                bottom: 0,
                zIndex: 1,
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 2,
                rowGap: 1.5,
                px: ROW_PX,
                py: 1.75,
                mt: outcome ? 2 : 0,
                bgcolor: "background.paper",
                borderTop: 1,
                borderColor: "divider",
                borderBottomLeftRadius: CARD_RADIUS,
                borderBottomRightRadius: CARD_RADIUS,
              }}
            >
              <Typography variant="body2" aria-live="polite" sx={{ mr: "auto", color: "text.secondary" }}>
                {footerText}
              </Typography>
              <Stack direction="row" spacing={1}>
                {back}
                <Button variant="contained" disabled={chosen.length === 0} loading={submitting} onClick={submit}>
                  {chosen.length > 1 ? `Connect ${chosen.length} repositories` : "Connect repository"}
                </Button>
              </Stack>
            </Box>
          </Paper>
        )}
      </Box>
    </PageLayout>
  );
};

export default GitHubCallbackPage;
