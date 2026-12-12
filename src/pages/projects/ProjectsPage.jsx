import { useState } from "react";
import { Alert, Box, Button, FormControlLabel, Switch } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PageLayout from "../../components/layouts/PageLayout";
import PageHeader from "../../components/general/PageHeader";
import SectionCard from "../../components/general/SectionCard";
import SearchField from "../../components/general/SearchField";
import LoadState from "../../components/general/LoadState";
import Pager from "../../components/general/Pager";
import ProjectsTable from "../../components/projects/ProjectsTable";
import ProjectStatusTabs, { ALL_PROJECTS } from "../../components/projects/ProjectStatusTabs";
import ProjectActionsMenu from "../../components/projects/ProjectActionsMenu";
import CreateProjectDialog from "../../components/projects/CreateProjectDialog";
import EditProjectDialog from "../../components/projects/EditProjectDialog";
import ProjectStatusDialog from "../../components/projects/ProjectStatusDialog";
import { listProjects } from "../../api/projectsApi";
import { usePagedList } from "../../hooks/usePagedList";
import { useLatched } from "../../hooks/useLatched";
import { useMembersPreview, useProjectTabCounts } from "../../hooks/useProjectsOverview";
import { useProjectsHealth } from "../../hooks/useProjectsHealth";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { isWorkspaceArchived } from "../../utils/workspace";
import { PROJECT_STATUS } from "../../constants/projects";
import { reveal } from "../../theme/motion";

const PROJECTS_PER_PAGE = 10;

const EMPTY_MESSAGES = {
  [ALL_PROJECTS]: "You're not in any project yet.",
  [PROJECT_STATUS.ACTIVE]: "No active projects.",
  [PROJECT_STATUS.COMPLETED]: "No completed projects.",
  [PROJECT_STATUS.ARCHIVED]: "No archived projects.",
};

// /workspaces/:workspaceSlug/projects: WorkspaceAccessGuard has loaded the workspace
// (and remounts this page when the workspace changes, so nothing from the previous one is shown).
// The workspace's projects, by tab (all / active / completed / archived), searchable and paged.
// Any member of an active workspace can create a project; the ⋮ menu shows what each project allows.
const ProjectsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const workspaceId = workspace.id;
  const [tab, setTab] = useState(ALL_PROJECTS);
  // which window is open: { type: "create" } or { type: "edit" | "complete" | "archive" | "restore" | "reopen", project }
  const [dialog, setDialog] = useState(null);
  // the windows render from this (kept a moment after closing, so they can play their close)
  const shown = useLatched(dialog);
  // bumped after every change, so the tab counts are fetched again
  const [version, setVersion] = useState(0);
  const readOnly = isWorkspaceArchived(workspace);
  // "Show archived" adds the archived projects to the All tab; the other tabs pick their own state
  const [showArchived, setShowArchived] = useState(false);

  const list = usePagedList(
    (params, signal) =>
      listProjects(
        workspaceId,
        {
          ...params,
          status: tab === ALL_PROJECTS ? undefined : tab,
          showArchived: tab === ALL_PROJECTS && showArchived ? true : undefined,
        },
        signal,
      ),
    [workspaceId, tab, showArchived],
    {
      size: PROJECTS_PER_PAGE,
      fallback: "Couldn't load your projects. Please try again.",
    },
  );
  const counts = useProjectTabCounts(workspaceId, version, showArchived);
  const projectIds = list.items.map((project) => project.id);
  const previews = useMembersPreview(projectIds);
  // the health labels come after the rows, in one request per page or search (PMP-184)
  const health = useProjectsHealth(workspaceId, projectIds);

  const changeTab = (next) => {
    setTab(next);
    list.setPage(0);
  };

  const closeDialog = () => setDialog(null);
  const afterChange = () => {
    closeDialog();
    list.reload();
    setVersion((v) => v + 1);
  };

  const query = list.search.trim();

  return (
    <PageLayout>
      <PageHeader
        title="Projects"
        subtitle={`All projects in ${workspace.name}.`}
        actions={
          !readOnly && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ type: "create" })}>
              Create project
            </Button>
          )
        }
      />

      {readOnly && (
        <Alert severity="info" sx={{ mb: 2 }}>
          This workspace is archived. Projects are read-only.
        </Alert>
      )}

      <SectionCard
        header={<ProjectStatusTabs value={tab} onChange={changeTab} counts={counts} />}
        toolbar={
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
            {tab === ALL_PROJECTS && (
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={showArchived}
                    onChange={(e) => {
                      setShowArchived(e.target.checked);
                      list.setPage(0);
                    }}
                  />
                }
                label="Show archived"
                slotProps={{ typography: { variant: "body2" } }}
                sx={{ mr: 0 }}
              />
            )}
            <SearchField value={list.search} onChange={list.setSearch} placeholder="Search projects" />
          </Box>
        }
      >
        <LoadState
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          isEmpty={list.items.length === 0}
          emptyMessage={query ? `No projects match "${query}".` : EMPTY_MESSAGES[tab]}
        >
          {/* the results arrive as one block, after each load (search, page, status tab) */}
          <Box sx={reveal(0)}>
            <ProjectsTable
              projects={list.items}
              previews={previews}
              health={health}
              renderActions={
                readOnly
                  ? undefined
                  : (project) => (
                      <ProjectActionsMenu project={project} onAction={(type, target) => setDialog({ type, project: target })} />
                    )
              }
            />
            <Pager
              page={list.page}
              size={list.size}
              total={list.total}
              totalPages={list.totalPages}
              shown={list.items.length}
              noun="project"
              onPageChange={list.setPage}
            />
          </Box>
        </LoadState>
      </SectionCard>

      {shown?.type === "create" && <CreateProjectDialog open={dialog?.type === "create"} onClose={closeDialog} />}
      {shown?.type === "edit" && (
        <EditProjectDialog open={dialog?.type === "edit"} project={shown.project} onClose={closeDialog} onSaved={afterChange} />
      )}
      {["complete", "archive", "restore", "reopen"].includes(shown?.type) && (
        <ProjectStatusDialog
          open={dialog?.type === shown.type}
          action={shown.type}
          project={shown.project}
          onClose={closeDialog}
          onDone={afterChange}
          onStale={list.reload}
        />
      )}
    </PageLayout>
  );
};

export default ProjectsPage;
