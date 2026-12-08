import { Link as RouterLink } from "react-router-dom";
import { Breadcrumbs, Link, Paper, Stack, Typography } from "@mui/material";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import LoadState from "../general/LoadState";
import NoWorkAccess from "../tasks/NoWorkAccess";
import RetroBoard from "./RetroBoard";
import { getRetro } from "../../api/retrosApi";
import { useAsync } from "../../hooks/useAsync";
import { PERMISSIONS } from "../../constants/projects";
import { can } from "../../utils/project";
import { sprintPath } from "../../utils/sprint";
import { LOADING_DELAY_SX } from "../../theme/motion";

const NotFound = () => (
  <Paper elevation={0} sx={{ p: { xs: 3, sm: 4 }, border: 1, borderColor: "divider", borderRadius: 2 }}>
    <Typography variant="h6" component="h2">
      Retrospective not found
    </Typography>
    <Typography color="text.secondary" sx={{ mt: 0.5 }}>
      This retrospective doesn't exist, or you no longer have access to it.
    </Typography>
  </Paper>
);

// A sprint's retrospective (PMP-148, backend retrospectives-docs.md), under the Sprints tab (…/sprints/retros/:retroId).
// Everyone with VIEW_WORK can read it, also in a read-only project. `onBack` opens the Sprints tab.
const RetroPage = ({ workspace, project, retroId, onBack }) => {
  const canView = can(project, PERMISSIONS.VIEW_WORK);
  const validId = /^\d+$/.test(retroId ?? "");
  const state = useAsync((signal) => getRetro(Number(retroId), signal), [retroId], {
    enabled: canView && validId,
    fallback: "Couldn't load the retrospective. Please try again.",
  });

  // the loaded retro, when it belongs to this project: its sprint goes in the trail
  const retro = state.data?.projectId === project.id ? state.data : null;

  let content;
  if (!canView) content = <NoWorkAccess />;
  else if (!validId) content = <NotFound />;
  else if (!state.data) {
    const missing = state.errorCode === "RESOURCE_NOT_FOUND" || state.errorCode === "BAD_REQUEST";
    content = missing ? (
      <NotFound />
    ) : (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, ...LOADING_DELAY_SX }}>
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={4} />
      </Paper>
    );
  } else if (!retro) {
    // a retro of another project, typed into this project's url
    content = <NotFound />;
  } else {
    content = <RetroBoard loaded={retro} workspace={workspace} project={project} />;
  }

  return (
    <Stack spacing={2}>
      {/* All sprints / the sprint (once loaded) / Retrospective */}
      <Breadcrumbs aria-label="Breadcrumb" sx={{ typography: "body2" }}>
        <Link
          component="button"
          type="button"
          onClick={onBack}
          underline="hover"
          color="inherit"
          sx={{ display: "inline-flex", alignItems: "center", font: "inherit" }}
        >
          <ChevronLeftRoundedIcon fontSize="small" sx={{ ml: -0.5 }} />
          All sprints
        </Link>
        {retro && (
          <Link component={RouterLink} to={sprintPath(workspace, project, retro.sprint.id)} underline="hover" color="inherit">
            {retro.sprint.name}
          </Link>
        )}
        <Typography variant="body2" color="text.primary" aria-current="page">
          Retrospective
        </Typography>
      </Breadcrumbs>
      {content}
    </Stack>
  );
};

export default RetroPage;
