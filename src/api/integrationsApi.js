import api from "./client";

// GitHub integration (R28, PMP-58; backend integrations-docs.md §3). Connecting needs INTEGRATION_MANAGE (Project
// Manager, every workspace admin); reading the settings and a task's links only project visibility / VIEW_WORK.

// 3.1 { configured, installUrl, authorizeUrl, autoMove, canManage, connections }
export const getGitHubSettings = (projectId, signal) =>
  api.get(`/projects/${projectId}/integrations/github`, { signal }).then((res) => res.data);

// 3.2 exchanges GitHub's one-time `code` for { connectToken, repositories } (nothing is stored yet)
export const authorizeGitHub = (projectId, code) =>
  api.post(`/projects/${projectId}/integrations/github/authorize`, { code }).then((res) => res.data);

// 3.3 connects one repository of that answer; the token lives 10 minutes
export const connectRepository = (projectId, { connectToken, repositoryId }) =>
  api
    .post(`/projects/${projectId}/integrations/github/repositories`, { connectToken, repositoryId })
    .then((res) => res.data);

// 3.4 existing links stay on their tasks, marked "Repository disconnected"
export const disconnectRepository = (projectId, connectionId) =>
  api.delete(`/projects/${projectId}/integrations/github/repositories/${connectionId}`);

// 3.5 the project's switches, `{ autoMove }` and / or `{ branchCommits }` (a missing one stays as it is); answers the
// whole settings
export const updateGitHubSettings = (projectId, body) =>
  api.patch(`/projects/${projectId}/integrations/github`, body).then((res) => res.data);

// 3.6 a task's (or subtask's) branches, commits and pull requests, newest first, as a PageResponse
export const listGitHubLinks = (projectId, taskId, { page = 0, size = 20 } = {}, signal) =>
  api
    .get(`/projects/${projectId}/tasks/${taskId}/github-links`, { params: { page, size }, signal })
    .then((res) => res.data);
