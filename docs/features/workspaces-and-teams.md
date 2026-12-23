# Workspaces, members, invitations and teams

**Requirements:** R02 workspaces, teams and membership; R03 roles; R04 access control. **Backend:** [workspaces-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/workspaces-docs.md), [teams-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/teams-docs.md), [roles-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/roles-docs.md).
**Related:** [authentication.md §3.5](../authentication.md#35-invitations) (invitation flow) · [projects-and-permissions.md](projects-and-permissions.md) · [files-and-images.md](files-and-images.md#3-avatars-and-logos) (workspace logo)

## 1. Workspaces

### Purpose

A workspace is the top-level container: it holds members, teams, projects and chats. A user can belong to several workspaces. **Roles are per workspace:** `WORKSPACE_ADMIN` or `WORKSPACE_MEMBER`, read from the workspace response's `role`.

### At a glance

| | |
| --- | --- |
| Routes | `/workspaces` (list and create), `/workspaces/:workspaceSlug` (Home), `…/members` |
| Pages | [WorkspacesPage](../../src/pages/workspace/WorkspacesPage.jsx), [WorkspacePage](../../src/pages/workspace/WorkspacePage.jsx), [WorkspaceMembersPage](../../src/pages/workspace/WorkspaceMembersPage.jsx), [HomeRedirect](../../src/pages/home/HomeRedirect.jsx) |
| Components | [src/components/workspace/](../../src/components/workspace/): `InviteDialog`, `NameDialog`, `WorkspaceSettingsDialog`, `WorkspaceMembersTable`, `HomeMenu`, `HomeSection`, `ProjectRows`, `AssignedToMe`, `RecentUpdates`, `GettingStarted`, `WorkspaceAvatar`; [WorkspaceSwitcher](../../src/components/layouts/WorkspaceSwitcher.jsx) |
| Context and hooks | [WorkspaceProvider](../../src/context/WorkspaceProvider.jsx) (`useWorkspaces()`), `useWorkspaceAccess()`, [useMyWork](../../src/hooks/useMyWork.js), [useProjectsHealth](../../src/hooks/useProjectsHealth.js) |
| API | [workspacesApi.js](../../src/api/workspacesApi.js) |
| Helpers | [utils/workspace.js](../../src/utils/workspace.js) (`isWorkspaceAdmin`, `isWorkspaceArchived`, `workspacePath`, `findWorkspace`, `parseWorkspaceId`, `ROLE_LABEL`), [utils/myWork.js](../../src/utils/myWork.js), [utils/people.js](../../src/utils/people.js), [utils/page.js](../../src/utils/page.js), [constants/workspaces.js](../../src/constants/workspaces.js) |
| Tests | `tests/utils.test.js`, `tests/myWork.test.js`, `tests/roles.test.js`, `tests/page.test.js` |
| Status | Implemented; the backend is in `main`. |

### How it works

- **The workspace list and the current workspace.** `WorkspaceProvider` loads `GET /workspaces` (not paginated) once, inside the shell.
  - The current workspace is the one in the URL, otherwise the last one opened (its id is kept in localStorage).
  - Mutations in `workspacesApi.js` dispatch `WORKSPACES_CHANGED`, and the provider reloads, so pages never patch the list by hand.
  - `refreshing` stays true while the list reloads, so the guard waits instead of calling a just-created workspace's slug unknown.
- **URLs use the slug; the API uses the id** (see [architecture.md §3.2](../architecture.md#32-url-rules)). A project response only has `workspaceId`, so take the workspace from `useWorkspaceAccess()`.
- **Home** (`/`, and where login lands) redirects to the current workspace's overview, or to `/workspaces` if there is none. The overview ([WorkspacePage](../../src/pages/workspace/WorkspacePage.jsx)) shows the caller's projects and work:
  - **Header:** the name over one line of facts (`workFacts`: "9 tasks assigned to you · 1 late · 2 due soon · 1 blocked", then the members, which link to the Members page), then Invite people, Create project and, for admins, a ⋯ menu ([HomeMenu](../../src/components/workspace/HomeMenu.jsx): Members, Workspace settings).
  - **Set up your workspace** ([GettingStarted](../../src/components/workspace/GettingStarted.jsx)): for admins, until it is done or hidden. Hiding is remembered per workspace in this browser.
  - **[ProjectRows](../../src/components/workspace/ProjectRows.jsx):** at most three active projects, the ones with the caller's nearest work (`projectsByWork`), with "3 of 6" when there are more. A row shows the health label, the running sprint or the WIP limits, "11 of 35 pts done" over a bar, and links to the Backlog and Board.
  - **[AssignedToMe](../../src/components/workspace/AssignedToMe.jsx):** the caller's tasks in groups from `workGroups`: Due soon (late or due within 7 days), In progress, To do.
  - **[RecentUpdates](../../src/components/workspace/RecentUpdates.jsx):** this workspace's notifications (`?workspaceId=`), opened through [useOpenNotification](../../src/hooks/useOpenNotification.js) like the bell.
  - **Where the data comes from.** There is no "my work" endpoint. [useMyWork](../../src/hooks/useMyWork.js) loads each active project's board, the caller's tasks and the running sprint. Completed projects are left out, and it reads at most 20 projects and 100 tasks per project.
- **Workspace settings** ([WorkspaceSettingsDialog](../../src/components/workspace/WorkspaceSettingsDialog.jsx)) are for admins only:
  - the logo, rename and the Assistant section (see [assistant-and-ai.md](assistant-and-ai.md#6-workspace-settings--assistant));
  - archive and restore, then delete, which is only possible once the workspace is archived (the backend requires this).
- **An archived workspace** (`archivedAt` set) can still be read, but every change returns `409 WORKSPACE_ARCHIVED`. Hide change controls with `isWorkspaceArchived`. [ProjectStateBanner](../../src/components/projects/ProjectStateBanner.jsx) says so on project pages.

### Members and roles

- **The Members page** ([WorkspaceMembersPage](../../src/pages/workspace/WorkspaceMembersPage.jsx)) is a paginated, searchable `PageResponse` list. Admins get a role dropdown per row (`PATCH /workspaces/{id}/members/{userId}`); everyone else sees a label.
- `409 LAST_WORKSPACE_ADMIN` is returned when a change would leave no admin.

### Invitations

- **Sending.** [InviteDialog](../../src/components/workspace/InviteDialog.jsx) sends a list of emails (`POST /workspaces/{id}/invitations`). `503 SERVICE_UNAVAILABLE` means an email could not be sent and nothing was kept, so the whole list must be retried.
- **Accepting.** Accepting is a public page; see [authentication.md §3.5](../authentication.md#35-invitations).

## 2. Teams

### Purpose

Named groups of workspace members, managed by workspace admins. A team can be added to a project in one step.

### At a glance

| | |
| --- | --- |
| Route | `/workspaces/:workspaceSlug/teams`, `?team=<id>` for the open team |
| Page | [TeamsPage](../../src/pages/teams/TeamsPage.jsx) |
| Components | [src/components/teams/](../../src/components/teams/): `TeamList`, `TeamPanel`, `TeamMenu`, `TeamMemberRow`, `AddTeamMembersDialog`; [PeoplePickerDialog](../../src/components/general/PeoplePickerDialog.jsx) |
| Hooks | [useTeamSizes](../../src/hooks/useTeamSizes.js), [usePagedList](../../src/hooks/usePagedList.js) |
| API | [teamsApi.js](../../src/api/teamsApi.js) |
| Permissions | workspace admins create, rename, delete and change members; members can look |
| Tests | none specific to teams; shared helpers in `tests/utils.test.js` |
| Status | Implemented; the backend is in `main`. |

### How it works

- **Layout.** The page sits right on the white page, with no cards:
  - left: the teams with their sizes ([TeamList](../../src/components/teams/TeamList.jsx), styled like the Settings section menu; one small request per team through [useTeamSizes](../../src/hooks/useTeamSizes.js));
  - right, behind a hairline: the open team ([TeamPanel](../../src/components/teams/TeamPanel.jsx): name and size, Add people, a ⋯ menu with Rename and Delete, then its people as rows, with Remove on hover).
- **Open team.** `?team=<id>`, or the first team when there is none. On a phone the page shows the list or the team, with "All teams" to go back.
- **Search.** The search field shows from 9 rows.
- **Errors.** `409 CONFLICT` means the team name is already taken in the workspace.
- **Shared picker.** Adding people to a team or to a project uses the same [PeoplePickerDialog](../../src/components/general/PeoplePickerDialog.jsx).

## 3. States

| State | What shows |
| --- | --- |
| Loading | skeletons with the loading delay; the workspace guard waits for the list |
| Slug not in the list / 404 | "Workspace not found" with a link back to `/workspaces` |
| No workspaces | `/workspaces` with Create workspace |
| Archived workspace | read-only; change controls hidden |
| Error | `LoadState` with Try again |

## 4. Known limitations

- **No UI for removing a workspace member or leaving a workspace.** The backend supports both (`DELETE /workspaces/{id}/members/{userId}`); the frontend has no function or button for it.
- **No pending-invitation list in the frontend.** Sent invitations are not shown or revoked here.
- **Home is assembled per project.** It loads each active project's board, because there is no cross-project "my work" endpoint.
- **No component tests.** The behaviour above was checked by hand, not by automated tests.
