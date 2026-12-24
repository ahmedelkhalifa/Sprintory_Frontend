# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository. It holds the rules and pitfalls; the full explanations are in [docs/](docs/README.md). Read the feature's page in `docs/features/` before you change that feature, and update it in the same PR.

## Commands

- `npm run dev` — Vite dev server on http://localhost:5173. It must match the backend's `FRONTEND_URL`, or CORS and cookies fail.
- `npm run lint` — ESLint (flat config, `react-hooks` + `react-refresh` rules).
- `npm test` — unit tests for the pure helpers in `src/utils/`, with Node's built-in runner (`node --test`, files in [tests/](tests/)).
- `npm run build` — production build into `dist/`.
- `npm run preview` — serve the built `dist/`.

There are no component, browser or end-to-end tests. CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs `npm ci`, `npm run lint`, `npm test` and `npm run build` on Node 24 for PRs and pushes to `main`; all four must pass. Never say a check passed unless it actually ran. More: [docs/development-and-testing.md](docs/development-and-testing.md).

## Environment

Copy [.env.example](.env.example) to `.env` (gitignored). Restart the dev server after any change.

- `VITE_API_URL` — the backend base URL **including** the version prefix, e.g. `http://localhost:8080/api/v1`. API paths in code are relative to it (`/auth/register`).
- `VITE_SKIP_AUTH=true` — put it in `.env.local`. A temporary dev bypass: `AuthProvider` skips `/auth/me` and uses a fake user. Never set it in a deployed build.
- `VITE_ENABLE_JIRA_IMPORT=true` — a build-time flag that shows Settings → Import from Jira. The backend needs its own `SPRINTORY_JIRA_IMPORT_ENABLED`. Use it only for an approved migration window; it is off by default.

More: [docs/configuration-and-deployment.md](docs/configuration-and-deployment.md).

## Stack

React 19 + Vite, plain JavaScript (`.jsx`, no TypeScript), MUI v9 with Emotion, React Router v7 (`BrowserRouter` / `<Routes>`, not the data router), axios, `@dnd-kit`, TipTap, `recharts`, `@stomp/stompjs`. No global store: page hooks, a few contexts, the URL and window events. See [docs/architecture.md](docs/architecture.md).

## Documentation map

| Topic | Read |
| --- | --- |
| Providers, routes, guards, state, real-time | [docs/architecture.md](docs/architecture.md) |
| Auth flows, cookies, refresh | [docs/authentication.md](docs/authentication.md) |
| Client, API modules ↔ backend docs, errors, files | [docs/api-integration.md](docs/api-integration.md) |
| Theme, layout, motion, dialogs, forms | [docs/ui-and-design-system.md](docs/ui-and-design-system.md) |
| Features | [docs/features/](docs/README.md#features) |
| Old contract notes (history only, not maintained) | [docs/archive/](docs/archive/README.md) |

## Backend contract

- **The Spring backend owns every `/api/v1` contract.** It is a separate repo (`../Sprintory_Backend`); its full documents are in its `docs/`. Each feature page here links the backend documents it relies on. When a backend document changes, update the API module and the feature page in the same PR.
- **JSON is camelCase.** Errors are shaped `{ status, code, message, path, fieldErrors? }`.
- **Branch on `err.response.data.code`, never on `message`.** Messages are safe to display. `VALIDATION_ERROR` carries `fieldErrors` as `{ field: message }`, which maps straight onto a form's `errors` state.
- **404 means "not found or not visible".** 403 means "visible, but not allowed".
- **Hiding a control is only for usability.** The backend enforces every rule.
- **Never recompute what the backend computes.** That includes totals, scores, health, conflicts, "blocked", workload and velocity. Never sum one page of a paginated list.

## Auth (details: [docs/authentication.md](docs/authentication.md))

- **Tokens live only in HttpOnly cookies set by the backend.** The frontend never reads or stores a token; login state is known only through `GET /auth/me`.
- **[src/api/client.js](src/api/client.js)** is the single axios instance (`withCredentials: true`).
  - Its response interceptor does a single-flight `POST /auth/refresh` on a `401 AUTHENTICATION_ERROR` and retries once.
  - Other 401s pass through, e.g. `INVALID_TOKEN` from email links. Paths in `AUTH_PATHS` are never refreshed.
  - On refresh failure it fires `AUTH_EXPIRED_EVENT` (except for `/auth/me`); `AuthProvider` clears the user, and `ProtectedRoute` redirects with `state.from`.
- **Anything else that must refresh calls the exported `refreshSession()`**, never `/auth/refresh` itself. This includes the SSE streams. Refresh tokens are single use, so a second parallel refresh logs the user out.
- **Single-use tokens.** Effects that send a single-use token once (verify email, OAuth callbacks) are guarded with a `useRef`, because StrictMode runs effects twice.
- **Google sign-in** is a full-page navigation to `{backend origin}/oauth2/authorization/google`, outside `/api/v1`.
- **Invitations.** A signed-out invitee's token is kept in localStorage ([utils/invitation.js](src/utils/invitation.js)), and `ProtectedRoute` sends them back to `/accept-invite` after login.

## Architecture rules

- **Routes are in [App.jsx](src/App.jsx).** Pages under `/workspaces/:workspaceSlug/...` go inside `WorkspaceAccessGuard`, and project pages inside `ProjectAccessGuard` ([ResourceAccessGuard.jsx](src/components/general/ResourceAccessGuard.jsx)).
  - Pages don't fetch the workspace or project themselves. They read `{ workspace, reloadWorkspace }` / `{ project, reloadProject }` with `useWorkspaceAccess()` / `useProjectAccess()` ([hooks/useResourceAccess.js](src/hooks/useResourceAccess.js)), and reload after a change.
- **Browser URLs use the workspace `slug`; API calls always use the numeric `id`.**
  - Build links with the path helpers: `workspacePath`, `projectsPath`, `projectPath`, `taskPath`, `projectTabPath`, `projectSettingsPath`, `sprintPath`, `milestonePath`, `notificationTargetPath`, `searchResultPath`, … Never build them by hand.
  - Never use an API `path` from a response as a route.
- **Project tabs.** [ProjectPage](src/pages/projects/ProjectPage.jsx) is the tabs' layout route. Tabs read what it shares with `useProjectPage()`.
  - A new tab needs an entry in [tabList.js](src/components/projects/overview/tabList.js) and a route in App.jsx.
  - A page that isn't a tab (allocations, workload, closure, assistant) goes in `OVERVIEW_PAGES`.
- **Permissions.** Show or hide controls with `can(project, permission)` from [utils/project.js](src/utils/project.js), using the caller's `permissions` on the project response, **never role names**. When a response has its own `canEdit` / `canDelete` / `canManage` / `canLog` / `scope`, follow that instead.
- **Read-only.** `isProjectReadOnly(project)` (the response's `readOnly`) and `isWorkspaceArchived(workspace)` decide whether anything can be changed. A `409 "Project is read-only."` fires `PROJECT_STATE_STALE_EVENT`, and the project reloads.
- **API modules.** One file per backend area in [src/api/](src/api/), named `<area>Api.js`, each importing the shared `api` and returning `res.data`.
  - Don't redefine an endpoint in another area's file.
  - List and get functions take an optional `AbortSignal` last; effects pass one and abort in their cleanup.
  - Use `errorMessage(err, fallback, overrides?)`, `isAbort(err)` and `isAiError(err)` from [utils/apiError.js](src/utils/apiError.js).
- **Data hooks** in [src/hooks/](src/hooks/): `useAsync` (one thing), `usePagedList` (a searchable `PageResponse`, starting from `EMPTY_PAGE`), `useSubmit` (a change plus its error text), `useFieldSave` (one task field at a time).
- **Cross-page reloads use window events**, not a store: `WORKSPACES_CHANGED`, `TASKS_CHANGED`, `TIME_LOGGED`, `CHAT_READ_CHANGED`, `PROJECT_STATE_STALE_EVENT`, `AUTH_EXPIRED_EVENT`.
- **Real-time.** REST is the source of truth. The SSE streams (`/notifications/stream`, `/projects/{id}/work-stream`) only say what to reload, and every (re)connect reloads, because there is no replay. Chat uses STOMP with a fresh `/chat/socket-token` for every connect. Never patch a remote change into optimistic state.
- **Files and pictures.**
  - Download them as Blobs through the client, never as plain links. Save with `saveBlob` once the Blob has fully arrived.
  - Load avatars and logos only through `usePicture`, never a bare `<img src>`.
  - `downloadUrl` / `previewUrl` start with `/api/v1`, so they go after the backend origin, not `VITE_API_URL`.
- **Rich text** (descriptions, comments, chat, charter scope, retro cards) uses the one editor setup in [src/components/editor/](src/components/editor/): `RichTextEditor` to write, `RichText` to show (node by node, **never as HTML**). Descriptions and comments travel as a JSON string, chat messages as an object. Rin's Markdown goes through [utils/markdown.js](src/utils/markdown.js) / `MarkdownText` (no HTML, safe links only).
- **Pages vs. components.**
  - `src/pages/<area>/` holds route-level components that compose a layout and a card or form.
  - Form logic and page pieces live in `src/components/<area>/`; shared pieces (`LoadState`, `Pager`, `ConfirmDialog`, …) in `general/`, reusable inputs in `forms/`.
  - Pure logic goes in `src/utils/` with a test in `tests/`.
- **Validation helpers** return `{ field: message }` with only the invalid fields, so the same object works for client and server errors.

## Feature pitfalls

Short reminders. The feature pages explain each one.

- **Tasks** ([task-management](docs/features/task-management.md)):
  - A status is a board column; "done" means a column of category `DONE`.
  - Use `assigneeIds` (array); `assigneeId` is deprecated.
  - Dates are a pair (`taskChanges` sends both or `clearDates`).
  - Confirmations (`OPEN_SUBTASKS_…`, `BLOCKED_TASK_…`, `SCHEDULE_CONFLICT_…_CONFIRMATION_REQUIRED`) ask and resend through `saveConfirmation` / `confirmedSave`.
  - A done task of an ended sprint is read-only except comments, files and time.
  - Won't do (`closedAsWontDo`) is never shown as Done.
  - Delete offers Undo (`UndoDeleteProvider`).
- **Board and Backlog** ([boards-and-sprints](docs/features/boards-and-sprints.md)):
  - Moves are optimistic and use `afterTaskId` (null = first).
  - Ranking needs `MANAGE_BACKLOG`, sprint changes `MANAGE_SPRINTS`, task edits and moves `EDIT_TASKS`.
  - "Sort by suggested order" never changes the saved order.
  - The work stream pauses while dragging.
- **Sprints:**
  - Request bodies come from `sprintRequest` (PATCH is partial, with `clearCapacity`).
  - Starting needs a goal and a task.
  - `completeSprintRequest` never sends both destinations.
  - Cancel needs `CANCEL_SPRINTS` (never the Scrum Master).
- **Retros:** follow the response's `canContribute` / `canManage` / `canEdit` / `canDelete`; votes are never counted here.
- **Time** ([scheduling-and-time](docs/features/scheduling-and-time.md)):
  - Durations go through `parseDuration` (no bare numbers, never rounded).
  - The day is `localIsoDate()`, never `toISOString`.
  - Totals come from the backend; never sum a page.
  - Only the caller's own entries can be edited, a manager's included.
- **Allocations and workload:** never name other projects. Visibility comes from `canSeeAllocations` / `canSeeWorkload`, and Viewers see nothing.
- **Health** ([reporting-and-analytics](docs/features/reporting-and-analytics.md)): the backend picks the label and counts. `overallocatedPeople: null` hides the row (never "None").
- **Exports:** one at a time per button; save only the fully arrived Blob.
- **Lifecycle:** there is no project delete. COMPLETED and ARCHIVED are read-only. Download the handover from its relative endpoint, never from `downloadUrl`.
- **Integrations** ([integrations](docs/features/integrations.md)):
  - GitHub's OAuth `state` is made here; Slack's comes from the backend. Both are kept in sessionStorage and the one-time `code` is sent once.
  - A Slack switch always sends all five booleans (`slackSwitchRequest`).
  - Turning on file sync always asks first.
  - A calendar feed URL is shown once and never stored.
- **Assistant** ([assistant-and-ai](docs/features/assistant-and-ai.md)):
  - **The assistant is called Rin** (`RIN_NAME`) in every text people read; code names keep `assistant`.
  - Its face is `RinMark`, never a sparkle icon.
  - The backend scores, explains and applies; never ship sample insights.
  - Writes are proposals the user applies; only `SET_PRIORITY`, `RAISE_TASK_PRIORITY` and `REASSIGN_TASK` have Apply on insight rows.
  - A new management action needs an entry in `MANAGEMENT_ACTIONS`, its field words, a `managementPage` and, if destructive, a warning.
- **Chat** ([collaboration-and-notifications](docs/features/collaboration-and-notifications.md)):
  - A send has no answer of its own; keep the draft until the message comes back or is refused.
  - Unread counts come from the server.
  - The selected channel and message are in the URL.
- **Notifications:** open them through `notificationTargetPath`. The SSE stream has no replay.
- **Charter:** edit controls follow the charter's own `canEdit`. Stakeholder contact details stay in the hook's state, never in a shared store.

## UI conventions (details: [docs/ui-and-design-system.md](docs/ui-and-design-system.md))

- **The visual language is the category standard (Jira-like):** white work surface, light-gray sidebar (`background.default`), hairline borders, and one blue only for primary actions, links, focus and the selected nav item's icon. No tinted panels or icon tiles.
- **Never hard-code colours** (no hex, no `"white"`). There is a light and a dark palette (`createAppTheme(mode)` in [src/theme/theme.js](src/theme/theme.js)).
  - Custom palette keys: `navActive`, `ai`, `rin`, `topBar`, `hero`, `pullRequest`, `chart.people`, `avatar`.
  - `primary.dark` is only a hover fill. Use `navActive.text` for strong blue text.
- **Radii come from [layout.js](src/theme/layout.js) through the theme;** don't repeat them in `sx`:
  - `CARD_RADIUS` 12px: cards and dialogs;
  - `PANEL_RADIUS` 8px: boxes inside a card, menus, popovers;
  - `CONTROL_RADIUS` 6px: buttons, fields, rows;
  - `PILL_RADIUS`: chips, counts, bars;
  - 4px: marks.
- **Shadows mean "floats or can be picked up".** Cards have a hairline border and no shadow. Openable or draggable cards get `theme.depth.soft` via `CARD_HOVER` / `pressableCard`. Don't set card shadows per page.
- **One type scale in the theme:** h4 for page titles, h6 for section titles, 14px body. Don't set sizes or weights per page.
- **Status pills.** Uppercase pills (`ToneChip`) for a task's status and labels; the `tag` look for the state of a sprint, project, milestone or retro.
- **Buttons** are not uppercased, have no ripple, and press to 0.97. `outlined` is the neutral default; `contained` is the blue primary.
- **Motion** ([motion.js](src/theme/motion.js)): animate only `transform` / `opacity`, and nothing on keyboard actions.
  - **Dialogs grow from their trigger** (`ZoomFromTrigger`). A dialog takes `open` (default `true`); a parent that renders it only while open uses `useLatched(state)`, so the close animation plays.
  - Keep open-dialog state out of big layouts (`ProjectDialogs`).
  - Presses follow `data-pressed` (`pressable`, `pressableCard`), never CSS `:active`.
  - Hovers use `hoverTransition(...)`.
  - Use `reveal(order)` / `revealChildren(start)` on whole sections, and `LOADING_DELAY_SX` on skeletons.
- **Confirmations** use [ConfirmDialog](src/components/general/ConfirmDialog.jsx): `tone="danger"` to delete or remove, `tone="warning"` for allowed-but-careful (archive), none for an ordinary confirmation. Hand-built dialogs use `ToneDialogTitle`.
- **Snackbars:** `severity="error"` for a refusal, `"warning"` only for something the user may not do.
- **Layout constants:** `SHORT_SCREEN` ([media.js](src/theme/media.js)) for short viewports, `HEADER_HEIGHT` for full-height content, `useFillViewport` for surfaces that fill the screen.
- **Landing page.** [public/welcome/index.html](public/welcome/index.html) is static, with its own CSS and scripts, so the MUI rules don't apply there. It is served at `/welcome/index.html` (the full name; Vite dev answers `/welcome/` with the app). The help page [how-to-use.html](public/welcome/how-to-use.html) beside it (tutorial videos and the user guide) uses the same kit; how to add a video is in [docs/configuration-and-deployment.md](docs/configuration-and-deployment.md#6-static-assets-and-the-landing-page). Their addresses are in [utils/landing.js](src/utils/landing.js). Its working files are in the gitignored `.taste-skill/`.
- **Product and direction records:** [PRODUCT.md](PRODUCT.md) and `.impeccable/` (the old guide also named a DESIGN.md, which is not in the repository).

## Conventions

- Functional components as `const X = () => {}` with `export default X`; 2-space indent, double quotes, semicolons.
- Gray text: `sx={{ color: "text.secondary" }}`. MUI v9's Typography ignores `color="text.secondary"` (it only knows `textSecondary`), and much old code still has it.
- MUI: use `slotProps` (`slotProps={{ input: ... }}`, `slotProps={{ paper: ... }}`), not the deprecated `InputProps` / `PaperProps` / `inputProps` / `primaryTypographyProps`.
- localStorage and sessionStorage are always read and written inside `try`; storage can be blocked.
- Short lowercase comments explaining *why*.
- Git: never commit to `main`. Use feature branches such as `features/<name>-pmp-123`, `UI/<name>`, `fix/<name>`, `docs/<name>`; PRs go into `main`. Commits and PR texts are in English.
- Don't commit `.env`, `.env.local` or any real token.
- Documentation changes ship with the code: update the feature's page in `docs/features/`, and this file if a rule changes.
