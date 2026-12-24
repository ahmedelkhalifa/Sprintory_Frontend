# Architecture

How the Sprintory frontend is put together: startup, providers, routing, access guards, state, the backend boundary, folder layout and real-time updates.

**Related:** [authentication.md](authentication.md) · [api-integration.md](api-integration.md) · [ui-and-design-system.md](ui-and-design-system.md) · [features/](README.md#features)

## 1. In one paragraph

Sprintory's frontend is a single-page app written in React 19 and plain JavaScript (`.jsx`, no TypeScript), built with Vite. It talks to one backend, the Spring Boot API in the separate `Sprintory_Backend` repository. All calls go through one axios client with cookie authentication. There is no global data store such as Redux. Each page loads its own data with small hooks, React context holds only what many pages share (the user, the workspaces, the colour mode, Undo after a delete), and the URL holds page state such as filters and the selected item. The backend makes every decision about permissions, totals, scores and validation. The frontend shows the result and hides controls the caller cannot use.

## 2. Startup and provider hierarchy

[src/main.jsx](../src/main.jsx) renders `<App />` inside `StrictMode` and [ColorModeProvider](../src/context/ColorModeProvider.jsx). [src/App.jsx](../src/App.jsx) adds the router, authentication and the protected routes.

```mermaid
flowchart TD
  A["main.jsx: StrictMode"] --> B["ColorModeProvider<br/>MUI theme (light / dark) + CssBaseline"]
  B --> C["App.jsx: BrowserRouter"]
  C --> D["AuthProvider<br/>GET /auth/me, user, logout"]
  D --> E["Routes"]
  E --> P["Public routes<br/>/login, /register, /activate-account,<br/>/verify-email, /reset-password, /accept-invite"]
  E --> F["ProtectedRoute<br/>needs a user, else /login with state.from"]
  F --> G["WorkspaceProvider<br/>GET /workspaces, current workspace"]
  G --> H["AppShell<br/>top bar, sidebar, AskRin"]
  H --> U["UndoDeleteProvider<br/>(around the page Outlet)"]
  U --> W["WorkspaceAccessGuard<br/>/workspaces/:workspaceSlug"]
  W --> X["ProjectAccessGuard<br/>.../projects/:projectId"]
  X --> Y["ProjectPage layout<br/>header + tabs + Outlet"]
  X --> T["TaskPage<br/>.../tasks/:taskId"]
```

| Provider or layout | File | What it holds | Read it with |
| --- | --- | --- | --- |
| `ColorModeProvider` | [ColorModeProvider.jsx](../src/context/ColorModeProvider.jsx) | `mode` (`light` / `dark` / `system`), `resolvedMode`, `setMode`. The choice is saved in localStorage. It builds the MUI theme with `createAppTheme(mode)`. | `useColorMode()` ([ColorModeContext.js](../src/context/ColorModeContext.js)) |
| `AuthProvider` | [AuthProvider.jsx](../src/context/AuthProvider.jsx) | `{ user, setUser, loading, logout }`. Calls `GET /auth/me` on mount and listens for `AUTH_EXPIRED_EVENT`. | `useAuth()` ([AuthContext.js](../src/context/AuthContext.js)) |
| `ProtectedRoute` | [ProtectedRoute.jsx](../src/components/general/ProtectedRoute.jsx) | Shows a spinner while loading. With no user it sends `/` to the landing page and anything else to `/login`. It also resumes a pending invitation. | layout route |
| `WorkspaceProvider` | [WorkspaceProvider.jsx](../src/context/WorkspaceProvider.jsx) | `{ workspaces, loading, refreshing, error, reload, current }`. Reloads on `WORKSPACES_CHANGED`. | `useWorkspaces()` ([WorkspaceContext.js](../src/context/WorkspaceContext.js)) |
| `AppShell` | [AppShell.jsx](../src/components/layouts/AppShell.jsx) | Top bar (search, colour mode, bell, user menu), sidebar or icon rail, the floating Ask Rin button. | layout route |
| `UndoDeleteProvider` | [UndoDeleteProvider.jsx](../src/context/UndoDeleteProvider.jsx) | The "deleted · Undo" snackbar after a task or subtask is deleted. It wraps the page so the snackbar stays when the page changes. | `useUndoDelete()` ([UndoDeleteContext.js](../src/context/UndoDeleteContext.js)) |
| `WorkspaceAccessGuard` / `ProjectAccessGuard` | [ResourceAccessGuard.jsx](../src/components/general/ResourceAccessGuard.jsx) | The loaded workspace or project, with a reload function. | `useWorkspaceAccess()` / `useProjectAccess()` ([useResourceAccess.js](../src/hooks/useResourceAccess.js)) |
| `ProjectPage` | [ProjectPage.jsx](../src/pages/projects/ProjectPage.jsx) | What the header shares with the tabs: member preview, `writable`, `openDialog`, `afterChange`, `goToTab`, `taskVersion`, … | `useProjectPage()` ([useProjectPage.js](../src/hooks/useProjectPage.js)) |

`StrictMode` runs effects twice in development. Effects that send something exactly once guard it with a `useRef`; examples are email verification and the OAuth callbacks.

## 3. Routing

The app uses React Router 7 in **declarative mode**: `BrowserRouter` with `<Routes>`, not the data router. All routes are in [App.jsx](../src/App.jsx).

### 3.1 Route map

| Path | Component | Guard |
| --- | --- | --- |
| `/login`, `/register`, `/activate-account`, `/verify-email`, `/reset-password` | [pages/auth/](../src/pages/auth/) | public |
| `/accept-invite?token=` | [AcceptInvitePage](../src/pages/workspace/AcceptInvitePage.jsx) | public; works signed in or out |
| `/` | [HomeRedirect](../src/pages/home/HomeRedirect.jsx) → the current workspace's overview, or `/workspaces` | protected |
| `/projects` | [ProjectsRedirect](../src/pages/projects/ProjectsRedirect.jsx) → the current workspace's Projects page | protected |
| `/workspaces` | [WorkspacesPage](../src/pages/workspace/WorkspacesPage.jsx) | protected |
| `/search` | [SearchPage](../src/pages/search/SearchPage.jsx) | protected; outside the workspace guard because results can span workspaces |
| `/settings` | [SettingsPage](../src/pages/settings/SettingsPage.jsx): profile, appearance, notifications, calendar feeds | protected |
| `/integrations/github/callback`, `/integrations/slack/callback` | [pages/integrations/](../src/pages/integrations/) | protected |
| `/workspaces/:workspaceSlug` | [WorkspacePage](../src/pages/workspace/WorkspacePage.jsx) (Home) | workspace guard |
| `…/members`, `…/teams`, `…/projects`, `…/audit-log`, `…/chats`, `…/chats/:projectId` | [WorkspaceMembersPage](../src/pages/workspace/WorkspaceMembersPage.jsx), [TeamsPage](../src/pages/teams/TeamsPage.jsx), [ProjectsPage](../src/pages/projects/ProjectsPage.jsx), [AuditLogPage](../src/pages/workspace/AuditLogPage.jsx), [ChatsPage](../src/pages/chats/ChatsPage.jsx) | workspace guard |
| `…/projects/:projectId` and its tab routes | [ProjectPage](../src/pages/projects/ProjectPage.jsx) + [ProjectTabPages.jsx](../src/pages/projects/ProjectTabPages.jsx) | project guard |
| `…/projects/:projectId/tasks/:taskId` | [TaskPage](../src/pages/tasks/TaskPage.jsx) | project guard; no project header |
| `*` | "Page not found" | — |

Project child routes: index (Overview), `chat`, `backlog`, `board`, `timeline`, `sprints`, `sprints/:sprintId`, `sprints/retros/:retroId`, `reports/:view?`, `files`, `settings/:section?`, `milestones/:milestoneId`, `allocations`, `workload`, `closure` and `assistant`. Anything else under a project redirects to Overview.

### 3.2 URL rules

- **Workspaces appear in URLs by slug; API calls use the numeric id.** The slug never changes, even when the workspace is renamed. Build links with `workspacePath`, `projectsPath`, `projectPath`, `taskPath` and the other `…Path` helpers in [utils/workspace.js](../src/utils/workspace.js), [utils/project.js](../src/utils/project.js) and the feature utils. Never build a path by hand.
- **Old numeric links still work.** A link like `/workspaces/<id>/…` redirects to the slug. The backend's notification emails use numeric ids, so this matters.
- **Tabs and pages.** A project tab is a child route whose id comes from [tabList.js](../src/components/projects/overview/tabList.js). `scrumOnly` tabs do not exist in Kanban projects, and `membersOnly` tabs are hidden from workspace admins who are not members. Pages such as `allocations`, `workload`, `closure` and `assistant` are listed in `OVERVIEW_PAGES` and keep the Overview tab selected.
- **The URL holds most page state**: the search, report and audit filters, the open team (`?team=`), the open conversation (`?conversation=`), the report filters, `?sprint=` on the Timeline, and so on. A link to the page reproduces it.

## 4. Access guards

```mermaid
sequenceDiagram
  participant R as Router
  participant WG as WorkspaceAccessGuard
  participant WP as WorkspaceProvider
  participant PG as ProjectAccessGuard
  participant API as Backend
  R->>WG: /workspaces/:slug/projects/:id/board
  WG->>WP: find slug in the workspace list
  alt list still loading or refreshing
    WG-->>R: wait (placeholder)
  else slug not in list
    WG-->>R: "Workspace not found"
  end
  WG->>API: GET /workspaces/{id}
  API-->>WG: workspace (or 404 / 403)
  WG->>PG: Outlet (workspace in context)
  PG->>API: GET /projects/{id}
  API-->>PG: project (with caller's permissions)
  alt project belongs to another workspace
    PG-->>R: redirect to the right workspace URL
  else 404 / 403 / invalid id
    PG-->>R: "Project not found"
  else network error
    PG-->>R: Retry
  end
  PG->>R: render ProjectPage / TaskPage
```

- A page under a guard renders only once its resource has loaded, and it remounts when the id changes. Pages never load the workspace or project themselves; they call `useWorkspaceAccess()` / `useProjectAccess()` and use `reloadWorkspace()` / `reloadProject()` after a change.
- `PROJECT_STATE_STALE_EVENT` from [client.js](../src/api/client.js) makes `ProjectAccessGuard` reload the project. The client fires it on a `409 "Project is read-only."`, and chat errors and lifecycle notifications fire it too.
- A new page under a workspace or project must go inside these routes.

## 5. State management

There is no Redux, Zustand or React Query. State is kept in these places:

| Kind of state | Where | Examples |
| --- | --- | --- |
| Server data for one page | local hooks: [useAsync](../src/hooks/useAsync.js) (one resource), [usePagedList](../src/hooks/usePagedList.js) (searchable `PageResponse` list), [useKeptData](../src/hooks/useKeptData.js) (keeps the previous page while the next one loads) | a board, a sprint list, a report |
| A change and its error text | [useSubmit](../src/hooks/useSubmit.js), [useFieldSave](../src/hooks/useFieldSave.js) (one task field at a time) | create project, edit a task field |
| Shared app data | the contexts in [src/context/](../src/context/) | user, workspace list, colour mode |
| Page state | the URL (`useSearchParams`) | search query, report filters, audit filters, open team, open conversation |
| Board and Backlog filters | `ProjectPage` state, shared with the tabs (`taskFilters`) | the filter bar; links can preset it with `?blockedOnly=true` and similar |
| Personal UI preferences | localStorage, always read inside `try` | sidebar collapsed, last workspace, task panel layout, report chart type, Rin's side panel |
| One-time OAuth state | sessionStorage | GitHub and Slack connect attempts |
| Cross-page signals | `window` events | see below |

**Window events.** The app uses a few events instead of a store, so a change in one place reloads lists elsewhere:

| Event | Fired by | Listened to by |
| --- | --- | --- |
| `AUTH_EXPIRED_EVENT` | [client.js](../src/api/client.js) when a refresh fails | `AuthProvider` (clears the user) |
| `PROJECT_STATE_STALE_EVENT` | client.js (409 read-only), chat, lifecycle notifications | `ProjectAccessGuard` |
| `WORKSPACES_CHANGED` | workspace mutations in [workspacesApi.js](../src/api/workspacesApi.js) | `WorkspaceProvider` |
| `TASKS_CHANGED` | `restoreTask`, an applied assistant proposal | [useTasksChanged](../src/hooks/useTasksChanged.js) (Board, Backlog, lists) |
| `TIME_LOGGED` | [timeEntriesApi.js](../src/api/timeEntriesApi.js) writes | [useTimeLogged](../src/hooks/useTimeLogged.js) (time panels) |
| `CHAT_READ_CHANGED` ([utils/chat.js](../src/utils/chat.js)) | [ProjectChatPanel](../src/components/chat/ProjectChatPanel.jsx) after marking a channel read | [useChatUnread](../src/hooks/useChatUnread.js), ProjectChatPanel |

**Aborting.** List and get functions in `src/api/` take an optional `AbortSignal` as their last argument. Effects pass one and abort it in their cleanup, so a stale response never overwrites newer state. Check for a cancelled request with `isAbort(err)` from [utils/apiError.js](../src/utils/apiError.js).

**Optimistic updates** are used only for drags on the Board and Backlog. Everything else waits for the backend's answer and then shows it.

## 6. Backend boundary

```mermaid
flowchart LR
  subgraph Browser
    UI["Pages and components"] --> API["src/api/*Api.js<br/>(one file per backend area)"]
    API --> C["client.js<br/>axios, withCredentials,<br/>401 refresh, Blob errors"]
    UI --> RT["Real-time hooks<br/>EventSource / STOMP"]
  end
  C -- "HTTPS + cookies<br/>VITE_API_URL" --> B["Spring Boot API<br/>/api/v1/**"]
  RT -- "SSE /notifications/stream<br/>SSE /projects/{id}/work-stream" --> B
  RT -- "WebSocket /ws/chat (STOMP)" --> B
  UI -- "full-page redirect" --> O["/oauth2/authorization/google<br/>GitHub / Slack OAuth"]
```

- **The backend** owns every rule: permissions, validation, scores and totals, health labels, schedule conflicts, insights, proposals and exports.
- **The frontend** turns responses into words and layouts, hides controls the caller cannot use (for usability only), validates forms early to give quick feedback, and handles loading, empty and error states.

See [api-integration.md](api-integration.md) for the client, error codes, pagination, files and real-time details.

## 7. Source layout

| Folder | What goes there |
| --- | --- |
| [src/pages/](../src/pages/) `<area>/` | Route-level components. They compose a layout and a card or form, e.g. `RegisterPage` = `AuthLayout` → `AuthCard` → `RegisterForm`. |
| [src/components/](../src/components/) `<area>/` | Feature components, grouped by area (see the table below). |
| [src/components/general/](../src/components/general/) | Shared building blocks: `LoadState`, `Pager`, `ConfirmDialog`, `NotFound`, `PeoplePickerDialog`, `PictureField`, `ToneChip`, `MoreButton`, `ToolbarList`, `UserAvatar`, the route guards. |
| [src/components/forms/](../src/components/forms/) | Reusable inputs: `FormField`, `PasswordField`. |
| [src/components/layouts/](../src/components/layouts/) | `AppShell`, `AuthLayout`, `PageLayout`, `NotificationBell`, `WorkspaceSwitcher`, `ColorModeToggle`. |
| [src/api/](../src/api/) | The axios client and one `<area>Api.js` per backend area. |
| [src/context/](../src/context/) | Providers and their contexts. |
| [src/hooks/](../src/hooks/) | Shared hooks (data loading, real-time, layout). Feature-only hooks sit next to their components, e.g. `components/board/useColumnConfig.jsx`. |
| [src/utils/](../src/utils/) | Pure helpers with no React. Most are unit-tested. |
| [src/constants/](../src/constants/) | Fixed values: task types and priorities, roles per template, audit actions, notification categories, charter and retro limits. |
| [src/theme/](../src/theme/) | Theme, layout sizes, motion, media queries, dialog and snackbar transitions. |
| [src/assets/](../src/assets/) | Images bundled by Vite (the Jira export guide screenshots). |
| [public/](../public/) | Files copied unchanged: the static landing page `public/welcome/`, the auth page images in `public/images/`. |
| [tests/](../tests/) | `node --test` unit tests for `src/utils/`. |

Feature component folders: `allocations`, `assistant` (with `chat`, `rin`, `summary`), `audit`, `auth`, `backlog`, `board`, `charter`, `chat`, `closure`, `editor`, `files`, `health`, `integrations`, `jiraimport`, `milestones`, `projects` (with `overview`, `settings`), `reports`, `retro`, `search`, `settings`, `sprints`, `tasks` (with `attachments`, `dependencies`, `details`, `filters`, `subtasks`), `teams`, `timeline`, `timelog`, `workload` and `workspace`.

## 8. Shared hooks

| Hook | Purpose |
| --- | --- |
| [useAsync](../src/hooks/useAsync.js) | Load one thing with an `AbortSignal`; tracks `data`, `loading`, `error`, `errorCode` and `reload`. |
| [usePagedList](../src/hooks/usePagedList.js) | Searchable, paginated server list (`PageResponse`). |
| [useKeptData](../src/hooks/useKeptData.js) | Keep the previous page on screen while the next page of the same list loads. |
| [useSubmit](../src/hooks/useSubmit.js) | Run a change; tracks `submitting` and the error message. |
| [useFieldSave](../src/hooks/useFieldSave.js) | Save one task or subtask field at a time, one save at a time, with confirmations. |
| [useProjectForm](../src/hooks/useProjectForm.js) | The create and edit project form. |
| [useResourceAccess](../src/hooks/useResourceAccess.js) | `useWorkspaceAccess()` / `useProjectAccess()`. |
| [useProjectPage](../src/hooks/useProjectPage.js) | What `ProjectPage` shares with its tabs. |
| [useMyWork](../src/hooks/useMyWork.js) | Home page: the caller's tasks and running sprints across active projects. There is no "my work" endpoint, so it loads each project's board. |
| [useProjectsHealth](../src/hooks/useProjectsHealth.js) / [useProjectsOverview](../src/hooks/useProjectsOverview.js) | Health labels for a project list (one batch request); counts per Projects tab. |
| [useTeamSizes](../src/hooks/useTeamSizes.js) | Member count per team. |
| [useSearchScope](../src/hooks/useSearchScope.js) | Where the top-bar search looks. |
| [useTaskFilterMatches](../src/hooks/useTaskFilterMatches.js) | Server-side task filter matches for the Board and Backlog filter bar. |
| [useTaskPanelView](../src/hooks/useTaskPanelView.js) | The Board's task window layout (center / sidebar). |
| [useTasksChanged](../src/hooks/useTasksChanged.js) / [useTimeLogged](../src/hooks/useTimeLogged.js) | React to the window events above. |
| [useNotificationStream](../src/hooks/useNotificationStream.js) / [useOpenNotification](../src/hooks/useOpenNotification.js) | Live unread count; opening a notification. |
| [useProjectWorkStream](../src/hooks/useProjectWorkStream.js) | Live Board and Backlog invalidations. |
| [useProjectChat](../src/hooks/useProjectChat.js) / [useChatUnread](../src/hooks/useChatUnread.js) | Chat history and STOMP; unread counts. |
| [usePicture](../src/hooks/usePicture.js) | Avatars and logos loaded through the client, shared and cached. |
| [useLatched](../src/hooks/useLatched.js) | Keep a closing dialog mounted so its exit animation plays. |
| [useFillViewport](../src/hooks/useFillViewport.js) / [useElementWidth](../src/hooks/useElementWidth.js) | Fill the rest of the screen; measure an element's width. |

## 9. Real-time

The app has three live channels. In all of them **REST stays the source of truth**: a live event only tells the page what to reload, except for chat messages, which arrive whole.

| Channel | Hook | Transport | Endpoint | What it does |
| --- | --- | --- | --- | --- |
| Notifications | [useNotificationStream](../src/hooks/useNotificationStream.js) (in `NotificationBell`) | SSE (`EventSource`, `withCredentials`) | `GET /notifications/stream` | Live unread count. There is no replay, so an open list reloads page 0 after a reconnect. On `CLOSED` it calls `refreshSession()` and reconnects with backoff. |
| Board and Backlog | [useProjectWorkStream](../src/hooks/useProjectWorkStream.js) (in `BoardTab`, `BacklogTab`) | SSE | `GET /projects/{id}/work-stream` | `work-changed` → a coalesced reload (200 ms), paused while dragging or waiting for a move. `access-revoked` → close and recheck access. Reconnects with backoff from 1 s to 30 s and reloads on every open. |
| Project chat | [useProjectChat](../src/hooks/useProjectChat.js), [useChatUnread](../src/hooks/useChatUnread.js) | WebSocket + STOMP (`@stomp/stompjs`) | `/ws/chat`, built from `VITE_API_URL` by `chatSocketUrl` | A fresh `/chat/socket-token` for every connect. Subscribes to `/topic/projects/{id}/chat/channels/{channelId}`, the channel list topic and `/user/queue/errors`. Unread counts come from the server, never counted locally. |

```mermaid
sequenceDiagram
  participant Tab as Board tab (user B)
  participant ES as EventSource
  participant API as Backend
  participant DB as PostgreSQL
  Tab->>ES: open /projects/42/work-stream
  ES-->>Tab: onopen → reload (no replay)
  Note over API,DB: user A moves a task
  DB-->>API: NOTIFY (after commit)
  API-->>ES: event: work-changed
  ES-->>Tab: invalidate (coalesced 200 ms, paused while dragging)
  Tab->>API: GET /projects/42/board (REST)
```

Other pages are not live. Reports and the Project health card reload when the window regains focus (`useReloadOnFocus`); retros poll every `RETRO_POLL_MS` (20 s); the handover export polls every 4 s while it runs.

## 10. Feature boundaries

Each feature owns its data:

- A tab or page loads what it shows. Tabs do not share caches; after a change the page calls its own `reload` or the guard's.
- Cross-feature links go through path helpers (`taskPath`, `sprintPath`, `milestonePath`, `notificationTargetPath`, `searchResultPath`, `insightActionPath`, …), never through response fields that hold API paths.
- One API file per backend area. Don't redefine an endpoint in another area's file.
- Feature pages: [docs/features/](README.md#features).
