import { BrowserRouter, Route, Routes } from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import WorkspaceProvider from "./context/WorkspaceProvider";
import ProtectedRoute from "./components/general/ProtectedRoute";
import { ProjectAccessGuard, WorkspaceAccessGuard } from "./components/general/ResourceAccessGuard";
import AppShell from "./components/layouts/AppShell";
import RegisterPage from "./pages/auth/RegisterPage";
import ActivateAccountPage from "./pages/auth/ActivateAccountPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";
import LoginPage from "./pages/auth/LoginPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import WorkspacesPage from "./pages/workspace/WorkspacesPage";
import WorkspacePage from "./pages/workspace/WorkspacePage";
import WorkspaceMembersPage from "./pages/workspace/WorkspaceMembersPage";
import TeamsPage from "./pages/teams/TeamsPage";
import ProjectsPage from "./pages/projects/ProjectsPage";
import ProjectPage from "./pages/projects/ProjectPage";
import ProjectChatPage from "./pages/projects/ProjectChatPage";
import ChatsPage from "./pages/chats/ChatsPage";
import {
  ProjectBacklogPage,
  ProjectBoardPage,
  ProjectFilesPage,
  ProjectMilestonePage,
  ProjectAllocationsPage,
  ProjectOverviewPage,
  ProjectReportsPage,
  ProjectRetroPage,
  ProjectSettingsPage,
  ProjectSprintsPage,
  ProjectSprintSummaryPage,
  ProjectTimelinePage,
  ProjectWorkloadPage,
  ProjectClosurePage,
  ProjectAssistantPage,
} from "./pages/projects/ProjectTabPages";
import ProjectsRedirect from "./pages/projects/ProjectsRedirect";
import HomeRedirect from "./pages/home/HomeRedirect";
import TaskPage from "./pages/tasks/TaskPage";
import SearchPage from "./pages/search/SearchPage";
import SettingsPage from "./pages/settings/SettingsPage";
import GitHubCallbackPage from "./pages/integrations/GitHubCallbackPage";
import { GITHUB_CALLBACK_PATH } from "./utils/github";
import SlackCallbackPage from "./pages/integrations/SlackCallbackPage";
import { SLACK_CALLBACK_PATH } from "./utils/slack";
import AuditLogPage from "./pages/workspace/AuditLogPage";
import AcceptInvitePage from "./pages/workspace/AcceptInvitePage";
import { INVITE_PATH } from "./utils/invitation";

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/activate-account" element={<ActivateAccountPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          {/* also the target of the emailed reset link (?token=...) */}
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* the emailed invitation link (?token=...); works signed in or not */}
          <Route path={INVITE_PATH} element={<AcceptInvitePage />} />

          {/* protected: everything inside needs a logged-in user */}
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <WorkspaceProvider>
                  <AppShell />
                </WorkspaceProvider>
              }
            >
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/projects" element={<ProjectsRedirect />} />
              <Route path="/workspaces" element={<WorkspacesPage />} />
              {/* results can span workspaces, so it sits outside the workspace guard */}
              <Route path="/search" element={<SearchPage />} />
              {/* the guards load the workspace / project first; pages under them read it from the guard.
                  the url names the workspace by slug (old /workspaces/<id> links redirect to it) */}
              <Route path="/workspaces/:workspaceSlug" element={<WorkspaceAccessGuard />}>
                <Route index element={<WorkspacePage />} />
                <Route path="members" element={<WorkspaceMembersPage />} />
                <Route path="audit-log" element={<AuditLogPage />} />
                <Route path="teams" element={<TeamsPage />} />
                <Route path="projects" element={<ProjectsPage />} />
                <Route path="chats" element={<ChatsPage />} />
                <Route path="chats/:projectId" element={<ChatsPage />} />
                <Route path="projects/:projectId" element={<ProjectAccessGuard />}>
                  {/* ProjectPage is the layout (header + tabs) and stays mounted; only the tab below it changes.
                      paths match the ids in components/projects/overview/tabList.js */}
                  <Route element={<ProjectPage />}>
                    <Route index element={<ProjectOverviewPage />} />
                    <Route path="chat" element={<ProjectChatPage />} />
                    <Route path="backlog" element={<ProjectBacklogPage />} />
                    <Route path="board" element={<ProjectBoardPage />} />
                    <Route path="timeline" element={<ProjectTimelinePage />} />
                    <Route path="sprints" element={<ProjectSprintsPage />} />
                    <Route path="sprints/:sprintId" element={<ProjectSprintSummaryPage />} />
                    <Route path="sprints/retros/:retroId" element={<ProjectRetroPage />} />
                    <Route path="reports/:view?" element={<ProjectReportsPage />} />
                    <Route path="files" element={<ProjectFilesPage />} />
                    <Route path="settings/:section?" element={<ProjectSettingsPage />} />
                    <Route path="milestones/:milestoneId" element={<ProjectMilestonePage />} />
                    <Route path="allocations" element={<ProjectAllocationsPage />} />
                    <Route path="workload" element={<ProjectWorkloadPage />} />
                    <Route path="closure" element={<ProjectClosurePage />} />
                    <Route path="assistant" element={<ProjectAssistantPage />} />
                    {/* anything else: ProjectPage redirects to Overview */}
                    <Route path="*" element={null} />
                  </Route>
                  {/* a task's own page, outside ProjectPage: no project header or tabs */}
                  <Route path="tasks/:taskId" element={<TaskPage />} />
                </Route>
              </Route>
              <Route path="/settings" element={<SettingsPage />} />
              {/* GitHub sends the browser back here after installing the app or signing in (PMP-58) */}
              <Route path={GITHUB_CALLBACK_PATH} element={<GitHubCallbackPage />} />
              {/* and Slack here, after a channel was chosen or refused */}
              <Route path={SLACK_CALLBACK_PATH} element={<SlackCallbackPage />} />
            </Route>
          </Route>

          <Route path="*" element={<div>Page not found</div>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
