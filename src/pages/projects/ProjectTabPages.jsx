import { useParams, useSearchParams } from "react-router-dom";
import { Alert, Box, Snackbar, Stack } from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LoadState from "../../components/general/LoadState";
import ProjectSettingsTab from "../../components/projects/settings/ProjectSettingsTab";
import ProjectDescriptionCard from "../../components/projects/overview/ProjectDescriptionCard";
import ProjectMembersCard from "../../components/projects/overview/ProjectMembersCard";
import BacklogTab from "../../components/backlog/BacklogTab";
import BoardTab from "../../components/board/BoardTab";
import SprintsTab from "../../components/sprints/SprintsTab";
import SprintSummaryPage from "../../components/sprints/SprintSummaryPage";
import RetroPage from "../../components/retro/RetroPage";
import ReportsTab from "../../components/reports/ReportsTab";
import ProjectFilesTab from "../../components/files/ProjectFilesTab";
import TimelineTab from "../../components/timeline/TimelineTab";
import CharterGoals from "../../components/charter/CharterGoals";
import CharterScope from "../../components/charter/CharterScope";
import CharterRecords from "../../components/charter/CharterRecords";
import OverviewPanel from "../../components/projects/overview/OverviewPanel";
import { CARD_PX } from "../../components/projects/overview/cardLayout";
import { useCharter } from "../../components/charter/useCharter";
import { canOpenProjectChat } from "../../utils/chat";
import { projectSettingsPath } from "../../utils/project";
import { useProjectAccess, useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { useProjectPage } from "../../hooks/useProjectPage";
import { LOADING_DELAY_SX, reveal, revealChildren } from "../../theme/motion";
import MilestonePage from "../../components/milestones/MilestonePage";
import ProjectMilestonesSection from "../../components/milestones/ProjectMilestonesSection";
import AllocationsPage from "../../components/allocations/AllocationsPage";
import TeamCapacityCard from "../../components/allocations/TeamCapacityCard";
import WorkloadPage from "../../components/workload/WorkloadPage";
import ClosureSummaryPage from "../../components/closure/ClosureSummaryPage";
import ProjectHealthCard from "../../components/health/ProjectHealthCard";
import AssistantCard from "../../components/assistant/AssistantCard";
import AssistantPage from "../../components/assistant/AssistantPage";
import { canSeeAllocations } from "../../utils/allocation";
import { canSeeAssistant } from "../../utils/insight";
import { useEffect } from "react";
import { EMPTY_TASK_FILTERS } from "../../utils/taskFilters";

// The project page's tabs, one route each (see App.jsx), rendered inside ProjectPage's layout.
// Only the tab's own content mounts and unmounts when the tab changes; what they share comes from useProjectPage().

// the Overview's two columns: the charter (wide) and the project at a glance (narrow), each a stack of its own, so a
// card sits 24px under the one above it whatever the other column's height
const OVERVIEW_COLUMNS = { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" };
const overviewGridSx = { display: "grid", gridTemplateColumns: OVERVIEW_COLUMNS, gap: 3, alignItems: "start" };
// below lg the two column boxes step aside (display: contents), so their cards become one list in the grid, put in
// reading order with `order`: the charter, then the side panel, then the records, then the members
const columnSx = { display: { xs: "contents", lg: "flex" }, flexDirection: "column", gap: 3, minWidth: 0 };
const phoneOrder = (n) => ({ order: { xs: n, lg: 0 } });

// .../projects/:projectId. Left: the description, goals and scope as separate cards (three documents of different
// lengths), then the stakeholders and the charter history as tabs. Right: one panel of glanceable facts (Status:
// health + task progress, Assistant, Team capacity, Milestones), then the members. The charter, the health and the milestones
// are members only. Template, key, created date and workspace are in the page header.
export const ProjectOverviewPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  // the charter is members only (a workspace admin outside the project would get 404), like the chat
  const member = canOpenProjectChat(project);
  const charter = useCharter(project, { writable: page.writable, enabled: member });
  const { charter: data, goals, editable } = charter;
  // ready once the charter has loaded or failed (or straight away for someone who can't see it)
  const charterReady = !member || Boolean(data) || Boolean(charter.state.error);

  return (
    <Stack spacing={3}>
      {/* everything waits for the charter (members only), so the description, goals and scope arrive together
          instead of the column growing under the reader; a slow charter shows a skeleton after 200ms */}
      {!charterReady ? (
        <OverviewPanel sx={LOADING_DELAY_SX}>
          <LoadState loading rows={4} px={CARD_PX} avatar={false} />
        </OverviewPanel>
      ) : (
        <>
          {charter.readOnlyReason && (
            <Alert severity="info" icon={<LockOutlinedIcon fontSize="inherit" />} sx={reveal(1)}>
              {charter.readOnlyReason} You can read the charter.
            </Alert>
          )}
          <Box sx={overviewGridSx}>
            {/* the cards come in one after another, the left column a step ahead of the side panel */}
            <Box sx={{ ...columnSx, ...revealChildren(1) }}>
              <OverviewPanel sx={phoneOrder(1)}>
                <ProjectDescriptionCard
                  project={project}
                  canEdit={page.canEdit}
                  onEdit={() => page.openDialog({ type: "edit" })}
                />
              </OverviewPanel>
              {/* the charter couldn't load: its error and Try again, under the description */}
              {member && !data && (
                <OverviewPanel sx={phoneOrder(1)}>
                  <LoadState error={charter.state.error} onRetry={charter.state.reload} px={CARD_PX} />
                </OverviewPanel>
              )}
              {data && (
                <OverviewPanel sx={phoneOrder(1)}>
                  <CharterGoals
                    project={project}
                    goals={goals}
                    editable={editable}
                    reordering={charter.reordering}
                    onReorder={charter.reorder}
                    onChanged={charter.afterChange}
                    onNotice={charter.showNotice}
                  />
                </OverviewPanel>
              )}
              {data && (
                <OverviewPanel sx={phoneOrder(1)}>
                  <CharterScope
                    project={project}
                    charter={data}
                    editable={editable}
                    onSaved={charter.afterChange}
                    onNotice={charter.showNotice}
                  />
                </OverviewPanel>
              )}
              {/* the stakeholders and the charter history, under the scope (after the side panel on phones) */}
              {data && (
                <CharterRecords
                  sx={phoneOrder(3)}
                  project={project}
                  workspace={workspace}
                  charter={data}
                  goals={goals}
                  editable={editable}
                  onStakeholdersChanged={charter.state.reload}
                  onNotice={charter.showNotice}
                  historyVersion={charter.historyVersion}
                />
              )}
            </Box>
            <Box sx={{ ...columnSx, ...revealChildren(2) }}>
              <OverviewPanel sx={phoneOrder(2)}>
                {/* health and task progress lead the side panel (PMP-184); the health part is members only */}
                <ProjectHealthCard
                  key={`health-${project.id}`}
                  workspace={workspace}
                  project={project}
                  member={member}
                  taskVersion={page.taskVersion}
                />
                {/* the top insights (PMP-194); never for a workspace admin outside the project */}
                {canSeeAssistant(project) && <AssistantCard key={`assistant-${project.id}`} workspace={workspace} project={project} />}
                {/* planned shares (PMP-52); a workspace admin outside the project manages them too, a Viewer sees none */}
                {canSeeAllocations(project) && <TeamCapacityCard key={`capacity-${project.id}`} workspace={workspace} project={project} />}
                {member && (
                  <ProjectMilestonesSection key={`milestones-${project.id}`} workspace={workspace} project={project} writable={page.writable} />
                )}
              </OverviewPanel>
              {/* directly under the side panel, also for someone who can't see the charter */}
              <OverviewPanel sx={phoneOrder(4)}>
                <ProjectMembersCard
                  project={project}
                  preview={page.preview}
                  loading={!page.preview}
                  canManage={page.canManage}
                  onSeeAll={() => page.goToSettings("people")}
                  onAdd={() => page.openDialog({ type: "add-people" })}
                />
              </OverviewPanel>
            </Box>
          </Box>
        </>
      )}

      <Snackbar
        open={Boolean(charter.notice)}
        autoHideDuration={5000}
        onClose={charter.clearNotice}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={charter.notice?.severity ?? "success"}
          variant="filled"
          onClose={charter.clearNotice}
          sx={{ width: "100%" }}
        >
          {charter.notice?.text}
        </Alert>
      </Snackbar>
    </Stack>
  );
};

const useUrlTaskFilters = (setTaskFilters) => {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const patch = {};
    if (searchParams.get("overdueOnly") === "true") patch.overdueOnly = true;
    if (searchParams.get("blockedOnly") === "true") patch.blockedOnly = true;
    const sprintId = searchParams.get("sprintId");
    if (sprintId) patch.sprintId = Number(sprintId) || sprintId;
    const milestoneId = searchParams.get("milestoneId");
    if (milestoneId) patch.milestoneId = Number(milestoneId) || milestoneId;

    if (Object.keys(patch).length === 0) return;

    setTaskFilters({ ...EMPTY_TASK_FILTERS, ...patch });
    setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("overdueOnly");
          next.delete("blockedOnly");
          next.delete("sprintId");
          next.delete("milestoneId");
          return next;
        },
        { replace: true },
    );
  }, [searchParams, setSearchParams, setTaskFilters]);
};
// .../backlog (Scrum only; ProjectPage sends Kanban projects back to Overview)
export const ProjectBacklogPage = () => {
  const { project } = useProjectAccess();
  const page = useProjectPage();
  useUrlTaskFilters(page.setTaskFilters);
  return (
      <BacklogTab
          project={project}
          writable={page.writable}
          taskVersion={page.taskVersion}
          filters={page.taskFilters}
          onFiltersChange={page.setTaskFilters}
      />
  );
};

// .../board
export const ProjectBoardPage = () => {
  const { project } = useProjectAccess();
  const page = useProjectPage();
  useUrlTaskFilters(page.setTaskFilters);
  return (
      <BoardTab
          project={project}
          writable={page.writable}
          taskVersion={page.taskVersion}
          filters={page.taskFilters}
          onFiltersChange={page.setTaskFilters}
          onOpenBacklog={() => page.goToTab("backlog")}
          onOpenSettings={() => page.goToSettings("board")}
      />
  );
};

// .../timeline (members only: ProjectPage sends anyone else to Overview)
export const ProjectTimelinePage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return <TimelineTab workspace={workspace} project={project} taskVersion={page.taskVersion} />;
};

// .../settings and .../settings/:section (people, board, archive); the old .../members url lands on people
export const ProjectSettingsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const { section } = useParams();
  const page = useProjectPage();

  return (
    <ProjectSettingsTab
      project={project}
      section={section}
      pathFor={(id) => projectSettingsPath(workspace, project, id)}
      writable={page.writable}
      workspaceArchived={page.workspaceArchived}
      people={{
        version: page.version,
        canManage: page.canManage,
        canEditRoles: page.canEditRoles,
        onAddPeople: () => page.openDialog({ type: "add-people" }),
        onAddTeam: () => page.openDialog({ type: "add-team" }),
        onRemove: (member) => page.openDialog({ type: "remove", member }),
        onEditRoles: (member) => page.openDialog({ type: "roles", member }),
      }}
      onSaved={page.afterChange}
      onAction={(type) => page.openDialog({ type })}
    />
  );
};

// .../sprints (Scrum only, like the backlog)
export const ProjectSprintsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return (
    <SprintsTab
      workspace={workspace}
      project={project}
      writable={page.writable}
    />
  );
};

// .../sprints/:sprintId: one sprint's page, ended ones included (the Sprints tab stays selected)
export const ProjectSprintSummaryPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const { sprintId } = useParams();
  const page = useProjectPage();
  // remounts for another sprint, so nothing of the previous one shows
  return (
    <SprintSummaryPage
      key={sprintId}
      workspace={workspace}
      project={project}
      sprintId={sprintId}
      writable={page.writable}
      onBack={() => page.goToTab("sprints")}
    />
  );
};

// .../sprints/retros/:retroId: a sprint's retrospective (the Sprints tab stays selected)
export const ProjectRetroPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const { retroId } = useParams();
  const page = useProjectPage();
  return (
    <RetroPage key={retroId} workspace={workspace} project={project} retroId={retroId} onBack={() => page.goToTab("sprints")} />
  );
};

// .../reports (the report cards) and .../reports/:view (one report); Kanban has the Time report only
export const ProjectReportsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const { view } = useParams();
  return <ReportsTab workspace={workspace} project={project} view={view} />;
};

// .../files (members only: ProjectPage sends anyone else to Overview)
export const ProjectFilesPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return <ProjectFilesTab workspace={workspace} project={project} writable={page.writable} />;
};
export const ProjectMilestonePage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const { milestoneId } = useParams();
  const page = useProjectPage();
  return (
      <MilestonePage
          key={milestoneId}
          workspace={workspace}
          project={project}
          milestoneId={milestoneId}
          writable={page.writable}
          onBack={() => page.goToTab("overview")}
      />
  );
};

// .../allocations (PMP-52): the Allocations page, opened from the Overview's Team capacity card; not a tab
export const ProjectAllocationsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return <AllocationsPage key={project.id} workspace={workspace} project={project} onBack={() => page.goToTab("overview")} />;
};

// .../workload (PMP-53): the Workload page, beside the Allocations page; not a tab
export const ProjectWorkloadPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return <WorkloadPage key={project.id} workspace={workspace} project={project} onBack={() => page.goToTab("overview")} />;
};

// .../closure (PMP-186): the frozen closure summary and the handover export; not a tab
export const ProjectClosurePage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return <ClosureSummaryPage key={project.id} workspace={workspace} project={project} onBack={() => page.goToTab("overview")} />;
};

// .../assistant (PMP-194): the project's insights, opened from the Overview's Assistant card
export const ProjectAssistantPage = () => {
  const { workspace } = useWorkspaceAccess();
  const { project } = useProjectAccess();
  const page = useProjectPage();
  return (
    <AssistantPage
      key={project.id}
      workspace={workspace}
      project={project}
      writable={page.writable}
      onProjectChanged={page.afterChange}
      onBack={() => page.goToTab("overview")}
    />
  );
};
