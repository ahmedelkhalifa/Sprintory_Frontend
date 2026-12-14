import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Alert, Box, Button, Chip, Link, Typography } from "@mui/material";
import { Add, PersonAddAltOutlined } from "@mui/icons-material";
import { listWorkspaceMembers } from "../../api/workspacesApi";
import { createTeam, listTeams } from "../../api/teamsApi";
import { listProjects } from "../../api/projectsApi";
import { listNotifications } from "../../api/notificationsApi";
import { useAuth } from "../../context/AuthContext";
import { useAsync } from "../../hooks/useAsync";
import { useMyWork } from "../../hooks/useMyWork";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { isWorkspaceAdmin, isWorkspaceArchived, workspacePath } from "../../utils/workspace";
import { projectTabPath } from "../../utils/project";
import { setupSteps, workFacts } from "../../utils/myWork";
import PageLayout from "../../components/layouts/PageLayout";
import PageHeader from "../../components/general/PageHeader";
import LoadState from "../../components/general/LoadState";
import AssignedToMe from "../../components/workspace/AssignedToMe";
import HomeMenu from "../../components/workspace/HomeMenu";
import ProjectRows from "../../components/workspace/ProjectRows";
import RecentUpdates from "../../components/workspace/RecentUpdates";
import GettingStarted from "../../components/workspace/GettingStarted";
import NameDialog from "../../components/workspace/NameDialog";
import InviteDialog from "../../components/workspace/InviteDialog";
import WorkspaceSettingsDialog from "../../components/workspace/WorkspaceSettingsDialog";
import CreateProjectDialog from "../../components/projects/CreateProjectDialog";
import { useLatched } from "../../hooks/useLatched";
import { LOADING_DELAY_SX, reveal } from "../../theme/motion";

const UPDATES_SHOWN = 6;

// size 1: only the totals are needed
const loadCounts = async (workspaceId, signal) => {
  const [projects, members, teams] = await Promise.all([
    listProjects(workspaceId, { size: 1 }, signal),
    listWorkspaceMembers(workspaceId, { size: 1 }, signal),
    listTeams(workspaceId, { size: 1 }, signal),
  ]);
  return { projects: projects.totalElements, members: members.totalElements, teams: teams.totalElements };
};

// /workspaces/:workspaceSlug, the home page: WorkspaceAccessGuard has loaded the workspace
// (and remounts this page when the workspace changes, so nothing from the previous one is shown)
const WorkspacePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { workspace, reloadWorkspace } = useWorkspaceAccess();
  const workspaceId = workspace.id;

  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const shownSettingsOpen = useLatched(settingsOpen || null);
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const shownProjectDialog = useLatched(projectDialogOpen || null);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);

  // the counts are extras: without them the header leaves the members out and the setup checklist stays away
  const countsState = useAsync((signal) => loadCounts(workspaceId, signal), [workspaceId]);
  const counts = countsState.data;
  const feed = useAsync((signal) => listNotifications({ workspaceId, size: UPDATES_SHOWN }, signal), [workspaceId], {
    fallback: "Couldn't load the updates. Please try again.",
  });
  const work = useMyWork(workspaceId, user?.id);
  // without a user id the hook never starts, which isn't loading
  const workLoading = Boolean(user?.id) && work.loading;

  const isAdmin = isWorkspaceAdmin(workspace);
  const archived = isWorkspaceArchived(workspace);
  const myProjects = work.data?.projects;

  // the setup checklist waits for every total it reads, so steps don't tick on one by one as they load
  const setupReady = isAdmin && !archived && counts && myProjects;
  const steps =
    setupReady &&
    setupSteps({
      projects: counts.projects,
      members: counts.members,
      teams: counts.teams,
      // a workspace with completed projects is past its first task
      tasks: myProjects.reduce((sum, summary) => sum + summary.board.total, counts.projects - work.data.activeTotal),
    });
  // The sections wait for every first load (loaded or failed), then come in one after another, top to bottom, so
  // nothing arrives out of order or pushes the page down (the setup checklist used to appear last, above all).
  // Only the first load: later reloads (a new team) update in place.
  const allLoaded = !workLoading && !feed.loading && !(isAdmin && !archived && countsState.loading);
  const [ready, setReady] = useState(false);
  if (allLoaded && !ready) setReady(true);
  // the order: the checklist (when shown), the projects, the caller's tasks, then the updates beside them
  const first = steps ? 1 : 0;

  const firstProject = myProjects?.[0]?.project;
  const setupActions = {
    project: { label: "Create project", onClick: () => setProjectDialogOpen(true) },
    invite: { label: "Invite people", onClick: () => setInviteOpen(true) },
    team: { label: "Create team", onClick: () => setTeamDialogOpen(true) },
    // tasks live in a project; without one, the first step comes first
    task: firstProject && { label: "Open board", to: projectTabPath(workspace, firstProject, "board") },
  };

  const membersPath = `${workspacePath(workspace)}/members`;

  // what's on the caller's plate, then the way to the members; a line high from the start, so nothing moves down
  const subtitle = (
    <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1, rowGap: 0.5, minHeight: 21, color: "text.secondary" }}>
      <Typography component="span">
        {/* a narrow line breaks between the facts, never inside one */}
        {ready && work.data && workFacts(work.data.items).map((fact) => fact.replaceAll(" ", "\u00a0")).join(" · ")}
        {ready && work.data && counts && " · "}
        {ready && counts && (
          <Link component={RouterLink} to={membersPath} color="inherit" underline="hover" sx={{ whiteSpace: "nowrap" }}>
            {counts.members} {counts.members === 1 ? "member" : "members"}
          </Link>
        )}
      </Typography>
      {archived && <Chip label="Archived" size="small" color="warning" sx={{ ml: 0.5 }} />}
    </Box>
  );

  const actions = (
    <>
      {isAdmin && !archived && (
        <Button variant="outlined" startIcon={<PersonAddAltOutlined />} onClick={() => setInviteOpen(true)}>
          Invite people
        </Button>
      )}
      {/* any member can create projects */}
      {!archived && (
        <Button variant="contained" startIcon={<Add />} onClick={() => setProjectDialogOpen(true)}>
          Create project
        </Button>
      )}
      {/* settings stay available when archived: that's where restore and delete are */}
      {isAdmin && <HomeMenu membersPath={membersPath} onSettings={() => setSettingsOpen(true)} />}
    </>
  );

  return (
    <PageLayout>
      <PageHeader title={workspace.name} subtitle={subtitle} actions={actions} />
      {archived && (
        <Alert severity="info" sx={{ mb: 3 }}>This workspace is archived and read-only.</Alert>
      )}

      {!ready ? (
        // a slow load shows a skeleton after 200ms
        <Box sx={LOADING_DELAY_SX}>
          <LoadState loading rows={5} px={0} avatar={false} />
        </Box>
      ) : (
        <>
          {steps && <GettingStarted workspaceId={workspaceId} steps={steps} actions={setupActions} sx={{ mb: 4, ...reveal(0) }} />}
          {/* the caller's projects (a few), their tasks under them, and what happened beside both behind a hairline
              (last on a phone) */}
          <Box
            sx={{
              display: "grid",
              columnGap: 5,
              rowGap: 5,
              alignItems: "start",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) clamp(300px, 28%, 372px)" },
            }}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
              <ProjectRows projects={myProjects} items={work.data?.items} workspaceTotal={counts?.projects} sx={reveal(first)} />
              <AssignedToMe
                items={work.data?.items}
                loading={workLoading}
                error={work.error}
                onRetry={work.reload}
                sx={reveal(first + 1)}
              />
            </Box>
            <RecentUpdates
              feed={feed}
              sx={{
                alignSelf: "stretch",
                pl: { lg: 4 },
                borderLeft: { lg: 1 },
                borderColor: { lg: "divider" },
                ...reveal(first + 2),
              }}
            />
          </Box>
        </>
      )}

      <InviteDialog open={inviteOpen} workspaceId={workspaceId} onClose={() => setInviteOpen(false)} />
      {shownSettingsOpen && (
        <WorkspaceSettingsDialog
          open={settingsOpen}
          workspace={workspace}
          onClose={() => setSettingsOpen(false)}
          onChanged={reloadWorkspace}
          onDeleted={() => navigate("/workspaces")}
        />
      )}
      {/* opens the new project once it's created */}
      {shownProjectDialog && <CreateProjectDialog open={projectDialogOpen} onClose={() => setProjectDialogOpen(false)} />}
      <NameDialog
        open={teamDialogOpen}
        title="Create team"
        label="Team name"
        onClose={() => setTeamDialogOpen(false)}
        onSubmit={async (name) => {
          await createTeam(workspaceId, name);
          countsState.reload();
        }}
      />
    </PageLayout>
  );
};

export default WorkspacePage;
