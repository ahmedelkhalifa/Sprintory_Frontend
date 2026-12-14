import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import LoadState from "../general/LoadState";
import NoWorkAccess from "../tasks/NoWorkAccess";
import RetroBoard from "./RetroBoard";
import RetroSkeleton from "./RetroSkeleton";
import { getRetro } from "../../api/retrosApi";
import { useAsync } from "../../hooks/useAsync";
import { PERMISSIONS } from "../../constants/projects";
import { can } from "../../utils/project";

const NotFound = () => (
  <Paper elevation={0} sx={{ p: { xs: 3, sm: 4 }, border: 1, borderColor: "divider" }}>
    <Typography variant="h6" component="h2">
      Retrospective not found
    </Typography>
    <Typography sx={{ mt: 0.5, color: "text.secondary" }}>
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

  let content;
  if (!canView) content = <NoWorkAccess />;
  else if (!validId) content = <NotFound />;
  else if (!state.data) {
    const missing = state.errorCode === "RESOURCE_NOT_FOUND" || state.errorCode === "BAD_REQUEST";
    content = missing ? (
      <NotFound />
    ) : state.error ? (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider" }}>
        <LoadState error={state.error} onRetry={state.reload} />
      </Paper>
    ) : (
      <RetroSkeleton />
    );
  } else if (state.data.projectId !== project.id) {
    // a retro of another project, typed into this project's url
    content = <NotFound />;
  } else {
    content = <RetroBoard loaded={state.data} workspace={workspace} project={project} />;
  }

  return (
    <Stack spacing={1}>
      <Box>
        {/* pulled out by its own padding, so the arrow starts on the page's edge like the title under it */}
        <Button
          startIcon={<ArrowBackRoundedIcon />}
          onClick={onBack}
          color="inherit"
          size="small"
          sx={{ ml: -1, color: "text.secondary" }}
        >
          All sprints
        </Button>
      </Box>
      {content}
    </Stack>
  );
};

export default RetroPage;
