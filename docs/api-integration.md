# Backend integration

How the frontend talks to the Spring Boot backend: the client, the API modules, errors, pagination, files, real-time and compatibility.

**Backend documentation:** the backend repository's [docs/](https://github.com/ahmedelkhalifa/Sprintory_Backend/tree/main/docs). Its guides explain how each feature works, and [api-conventions.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/api-conventions.md) gives the rules every endpoint follows. Exact endpoints and fields are in [reference/api/](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reference/README.md), error codes in [reference/errors.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reference/errors.md), and settings in [reference/configuration.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reference/configuration.md). This page explains how the frontend uses them.
**Related:** [authentication.md](authentication.md) · [architecture.md](architecture.md#6-backend-boundary) · [configuration-and-deployment.md](configuration-and-deployment.md)

## 1. Who does what

| Backend (authoritative) | Frontend |
| --- | --- |
| Every permission check (404 when you can't see it, 403 when you can see it but can't change it) | Hides or disables controls with the caller's `permissions`, `canEdit`, `canManage`, … **for usability only** |
| Validation of every request | Early form validation for quick feedback ([utils/validation.js](../src/utils/validation.js) and feature validators). Server `fieldErrors` use the same shape. |
| Totals, scores, health labels, schedule conflicts, "blocked", workload levels, velocity averages, insights | Shows them as sent. **Never recompute or add them up**, e.g. never sum one page of time entries. |
| Rich text sanitising, mention resolution, file type checks, image conversion to WebP | Draws rich text node by node (never as HTML), pre-checks file sizes and counts |
| Proposals: preview, re-validation, apply as the user | Shows the preview and sends Apply / Cancel |
| Exports (PDF / CSV / ZIP), handover archives | Downloads the Blob and saves it |

## 2. The client

[src/api/client.js](../src/api/client.js) exports the only axios instance:

- `baseURL` = `import.meta.env.VITE_API_URL`, falling back to `http://localhost:8080/api/v1`. **It already includes `/api/v1`**, so paths in code are relative: `api.get("/projects/7")`.
- `withCredentials: true`, so the auth cookies are sent cross-origin.
- **Response interceptor**, in this order:
  1. A `Blob` error body (from a file download) is parsed back into JSON, so `code` can be read.
  2. `409` with the message `"Project is read-only."` fires `PROJECT_STATE_STALE_EVENT`, and the project reloads.
  3. A `401 AUTHENTICATION_ERROR` triggers a single-flight refresh and one retry (see [authentication.md](authentication.md#36-session-refresh-and-expiry)).
- Exports: `default api`, `refreshSession`, `AUTH_EXPIRED_EVENT`, `PROJECT_STATE_STALE_EVENT`.

No request interceptor exists. There is no auth header, CSRF token or tracing header.

## 3. API modules

One file per backend area in [src/api/](../src/api/), named `<area>Api.js`. Each imports the shared `api`, returns `res.data`, and takes an optional `AbortSignal` as the last argument of list and get functions. **Don't define an endpoint in another area's file.** Mutations that other screens depend on dispatch a window event (`WORKSPACES_CHANGED`, `TIME_LOGGED`, `TASKS_CHANGED`).

The backend guides below are in the backend repository's `docs/` folder and explain how each area works. The reference pages, in `docs/reference/`, have the exact endpoints and fields.

| Module | Backend area | Backend guide | Reference (`reference/…`) | Feature page |
| --- | --- | --- | --- | --- |
| [authApi.js](../src/api/authApi.js) | `/auth/**`, Google OAuth | `auth-endpoints.md` | `api/authentication.md` | [authentication.md](authentication.md) |
| [workspacesApi.js](../src/api/workspacesApi.js) | workspaces, members, invitations | `workspaces-docs.md`, `roles-docs.md` | `api/workspaces.md` | [workspaces-and-teams](features/workspaces-and-teams.md) |
| [teamsApi.js](../src/api/teamsApi.js) | teams | `teams-docs.md` | `api/teams.md` | [workspaces-and-teams](features/workspaces-and-teams.md) |
| [projectsApi.js](../src/api/projectsApi.js) | projects, members, roles, board, columns, lifecycle | `projects-docs.md`, `roles-docs.md`, `board-docs.md`, `project-lifecycle-docs.md` | `api/projects.md`, `api/board-columns.md`, `api/project-lifecycle.md` | [projects-and-permissions](features/projects-and-permissions.md), [boards-and-sprints](features/boards-and-sprints.md) |
| [closureApi.js](../src/api/closureApi.js), [handoverApi.js](../src/api/handoverApi.js) | closure summary, handover export | `project-lifecycle-docs.md` | `api/project-lifecycle.md` | [reporting-and-analytics](features/reporting-and-analytics.md#7-project-lifecycle-closure-and-handover) |
| [tasksApi.js](../src/api/tasksApi.js) | tasks, subtasks, history, watch, assignees | `tasks-docs.md`, `task-history-docs.md`, `multiple-assignees-docs.md` | `api/tasks.md` | [task-management](features/task-management.md) |
| [commentsApi.js](../src/api/commentsApi.js), [mentionsApi.js](../src/api/mentionsApi.js) | comments, mentionables | `comments-docs.md`, `mentions-docs.md` | `api/comments.md`, `api/mentions.md` | [task-management](features/task-management.md#5-comments-mentions-and-history) |
| [dependenciesApi.js](../src/api/dependenciesApi.js) | task dependencies | `dependencies-docs.md` | `api/dependencies.md` | [task-management](features/task-management.md#6-dependencies) |
| [attachmentsApi.js](../src/api/attachmentsApi.js) | task attachments | `attachments-docs.md` | `api/attachments.md` | [files-and-images](features/files-and-images.md) |
| [projectFilesApi.js](../src/api/projectFilesApi.js), [imagesApi.js](../src/api/imagesApi.js) | project files; avatars and logos | `project-files-docs.md`, `images-docs.md`, `s3-storage-docs.md` | `api/project-files.md`, `api/avatars-and-logos.md` | [files-and-images](features/files-and-images.md) |
| [sprintsApi.js](../src/api/sprintsApi.js) | sprints, capacity, close / cancel | `sprints-docs.md` | `api/sprints.md` | [boards-and-sprints](features/boards-and-sprints.md) |
| [retrosApi.js](../src/api/retrosApi.js) | retrospectives | `retrospectives-docs.md` | `api/retrospectives.md` | [boards-and-sprints](features/boards-and-sprints.md#6-retrospectives) |
| [charterApi.js](../src/api/charterApi.js) | project charter | `project-charter-docs.md` | `api/project-charter.md` | [projects-and-permissions](features/projects-and-permissions.md#6-project-charter) |
| [milestonesApi.js](../src/api/milestonesApi.js) | milestones | `milestones-docs.md` | `api/milestones.md` | [scheduling-and-time](features/scheduling-and-time.md#2-milestones) |
| [scheduleApi.js](../src/api/scheduleApi.js) | timeline | `schedule-docs.md` | `api/schedule.md` | [scheduling-and-time](features/scheduling-and-time.md#1-timeline-gantt-and-task-dates) |
| [timeEntriesApi.js](../src/api/timeEntriesApi.js) | time logging, time reports | `time-logging-docs.md`, `time-reporting-docs.md` | `api/time-logging.md` | [scheduling-and-time](features/scheduling-and-time.md#3-time-logging) |
| [allocationsApi.js](../src/api/allocationsApi.js) | allocations, workload | `allocations-docs.md`, `workload-docs.md` | `api/allocations-and-workload.md` | [scheduling-and-time](features/scheduling-and-time.md#5-allocations) |
| [reportsApi.js](../src/api/reportsApi.js), [burndownApi.js](../src/api/burndownApi.js), [velocityApi.js](../src/api/velocityApi.js), [exportsApi.js](../src/api/exportsApi.js) | reports, burndown, velocity, exports | `reports-docs.md`, `burndown-docs.md`, `report-exports-docs.md` | `api/reports.md` | [reporting-and-analytics](features/reporting-and-analytics.md) |
| [projectHealthApi.js](../src/api/projectHealthApi.js) | project health | `project-health-docs.md` | `api/project-health.md` | [reporting-and-analytics](features/reporting-and-analytics.md#6-project-health) |
| [chatApi.js](../src/api/chatApi.js) | chat history, channels, read state, socket token | `project-chat-docs.md` | `api/chat.md` | [collaboration-and-notifications](features/collaboration-and-notifications.md#1-project-chat-and-workspace-chats) |
| [notificationsApi.js](../src/api/notificationsApi.js) | notifications, preferences, stream | `notifications-docs.md` | `api/notifications.md` | [collaboration-and-notifications](features/collaboration-and-notifications.md#2-notifications) |
| [auditApi.js](../src/api/auditApi.js) | audit log | `audit-log-docs.md` | `api/audit-log.md` | [collaboration-and-notifications](features/collaboration-and-notifications.md#4-audit-log) |
| [searchApi.js](../src/api/searchApi.js) | universal search | `search-docs.md` | `api/search.md` | [collaboration-and-notifications](features/collaboration-and-notifications.md#5-universal-search) |
| [integrationsApi.js](../src/api/integrationsApi.js), [calendarFeedsApi.js](../src/api/calendarFeedsApi.js), [slackApi.js](../src/api/slackApi.js), [jiraImportApi.js](../src/api/jiraImportApi.js) | GitHub, iCal, Slack, Jira import | `integrations-docs.md`, `slack-docs.md`, `jira-import-docs.md`, `jira-format-repair-docs.md` | `api/github-integration.md`, `api/calendar-feeds.md`, `api/slack-integration.md`, `api/jira-import.md` | [integrations](features/integrations.md) |
| [assistantApi.js](../src/api/assistantApi.js), [insightsApi.js](../src/api/insightsApi.js), [assistantChatApi.js](../src/api/assistantChatApi.js), [summariesApi.js](../src/api/summariesApi.js), [proposalsApi.js](../src/api/proposalsApi.js) | AI settings, insights and priorities, chat, summaries, proposals | `ai-docs.md` | `api/assistant.md`, `assistant-tools.md` | [assistant-and-ai](features/assistant-and-ai.md) |

The project's real-time Board and Backlog stream (`realtime-work-docs.md`) has no API module; [useProjectWorkStream](../src/hooks/useProjectWorkStream.js) opens it directly (§8).

## 4. Requests and responses

- **JSON in camelCase.** Dates are ISO strings. Calendar days are `YYYY-MM-DD`, made from the user's local day with `localIsoDate()`, never with `toISOString()`.
- **Ids in paths are numeric.** Workspace slugs appear only in browser URLs.
- **PATCH is partial.** Some fields come in pairs or have explicit clear flags (task dates with `clearDates`, sprint `clearCapacity`). The request builders in utils (`taskChanges`, `sprintRequest`, `milestoneRequest`, `stakeholderRequest`, …) produce the exact body; use them.
- **Confirmation round trips.** Some writes answer `409` with a code that asks for confirmation: `OPEN_SUBTASKS_CONFIRMATION_REQUIRED`, `BLOCKED_TASK_CONFIRMATION_REQUIRED`, `SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED` and `EARLY_CLOSE_CONFIRMATION_REQUIRED`. The UI asks and resends with the flag. Use `saveConfirmation` / `confirmedSave`, which chain several confirmations.
- **Long calls.** Asking Rin, generating a summary and Rin's backlog order wait up to 70 s (`timeout` in [assistantChatApi.js](../src/api/assistantChatApi.js), [summariesApi.js](../src/api/summariesApi.js), [insightsApi.js](../src/api/insightsApi.js)).

## 5. Errors

Every error body has this shape (backend `api-conventions.md`):

```jsonc
{ "timestamp": "…", "status": 409, "code": "WORKSPACE_ARCHIVED", "message": "…", "path": "/api/v1/…", "fieldErrors": { "name": "must not be blank" } }
```

Rules:

- **Branch on `code`, never on `message`.** Messages are safe to show.
- `VALIDATION_ERROR` → put `fieldErrors` straight into the form's `errors` state (`{ field: message }`).
- Outside the auth forms, use `errorMessage(err, fallback, overrides?)` from [utils/apiError.js](../src/utils/apiError.js). Overrides are a page's own texts by code; `null` means "use the backend's message". No response at all becomes `NETWORK_ERROR` ("Can't reach the server.").
- `isAbort(err)` → a request cancelled by an effect cleanup. Ignore it.
- `isAiError(err)` → `AI_UNAVAILABLE`, `AI_DISABLED`, `AI_RATE_LIMIT` or `AI_BUDGET_EXCEEDED`. Show the text next to the input and keep the draft.
- **404 means "not found, or you can't see it"** (on purpose). The access guards turn a 404 on the workspace or project into one "not found" screen.
- `409 WORKSPACE_ARCHIVED`: any change in an archived workspace. `409 CONFLICT "Project is read-only."`: any change in a completed or archived project. Hide change controls with `isWorkspaceArchived` / `isProjectReadOnly` instead of waiting for these.

Common codes:

| Code | Status | Typical cause |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | a field rule; see `fieldErrors` |
| `BAD_REQUEST` | 400 | malformed JSON, a non-numeric id, a cross-workspace reference |
| `AUTHENTICATION_ERROR` | 401 | no valid access cookie; the client refreshes |
| `ACCESS_DENIED` | 403 | visible, but the permission is missing |
| `RESOURCE_NOT_FOUND` | 404 | missing or not visible |
| `CONFLICT` | 409 | a name in use, a read-only project, a stale state |
| `WORKSPACE_ARCHIVED` | 409 | a change in an archived workspace |
| `LAST_WORKSPACE_ADMIN` / `LAST_PROJECT_MANAGER` | 409 | would leave no admin or manager |
| `…_CONFIRMATION_REQUIRED` | 409 | resend with the confirmation flag (§4) |
| `AI_*` | 409 / 429 / 503 | assistant errors (see the list above) |
| `SERVICE_UNAVAILABLE` | 503 | email or a provider failed |
| `INTERNAL_ERROR` | 500 | anything unexpected |

The backend guides explain the codes of each feature; the full list of error codes is in [reference/errors.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reference/errors.md).

## 6. Pagination

Lists that can grow return a `PageResponse`:

```jsonc
{ "content": [], "page": 0, "size": 20, "totalElements": 37, "totalPages": 2 }
```

- `page` is 0-based. `size` defaults to 20, and the backend caps it at 100 (`MAX_PAGE_SIZE`). `q` searches on the server, case-insensitive.
- Start from `EMPTY_PAGE` in [utils/page.js](../src/utils/page.js). Load with [usePagedList](../src/hooks/usePagedList.js). Show pages with [Pager](../src/components/general/Pager.jsx).
- `readAllPages` loads every page when a screen needs a whole list; it stops after 50 pages.
- Some lists are cursor or "Load more" based instead: notifications, comments, chat history (`before`), task history.
- `GET /workspaces` is **not** paginated.

## 7. Files

| Direction | How |
| --- | --- |
| **Upload** | `multipart/form-data` through `api`. Attachments and project files: all or nothing, at most 5 files of 20 MB (`validateAttachments` checks first; the backend decides). Images come back as `.webp`, so the list reloads after an upload. Avatars and logos are cropped square and sent as WebP of at most 512 px ([PictureField](../src/components/general/PictureField.jsx)). |
| **Download** | Always `responseType: "blob"` through the client, **never a plain link**: a plain link cannot refresh an expired login. Save with `saveBlob` ([utils/download.js](../src/utils/download.js)) only after the whole Blob has arrived, under the `Content-Disposition` name. The client parses a Blob error back into JSON. |
| **Images on screen** | [usePicture](../src/hooks/usePicture.js) loads avatars and logos as object URLs, one request per picture for the whole page. A `404` (no picture) is remembered for 5 minutes. Attachment previews ([AttachmentImage](../src/components/tasks/attachments/AttachmentImage.jsx)) call `refreshSession()` once on an error. |
| **Backend URLs in responses** | `downloadUrl` / `previewUrl` already start with `/api/v1`, so they go after the backend **origin**, not after `VITE_API_URL`. The handover export is downloaded from its relative endpoint, never from `downloadUrl`. |

## 8. Real-time

| What | Transport | URL |
| --- | --- | --- |
| Notifications | SSE | `${VITE_API_URL}/notifications/stream` |
| Board and Backlog invalidation | SSE | `${VITE_API_URL}/projects/{id}/work-stream` |
| Chat | STOMP over WebSocket | `ws(s)://<api host>/ws/chat`, from `chatSocketUrl` in [utils/chat.js](../src/utils/chat.js). It is authenticated with a short-lived token from `GET /chat/socket-token`. |

`EventSource` sends cookies only with `{ withCredentials: true }`. It cannot refresh an expired login, so the hooks call `refreshSession()` and reconnect with backoff. Design details: [architecture.md §9](architecture.md#9-real-time).

## 9. Frontend routes the backend depends on

The backend builds links to frontend pages. These paths must keep working:

| Backend setting | Frontend route |
| --- | --- |
| `VERIFY_EMAIL_PATH` (`/verify-email`) | [VerifyEmailPage](../src/pages/auth/VerifyEmailPage.jsx) |
| `RESET_PASSWORD_PATH` (`/reset-password`) | [ResetPasswordPage](../src/pages/auth/ResetPasswordPage.jsx) |
| `INVITE_PATH` (`/accept-invite`) | [AcceptInvitePage](../src/pages/workspace/AcceptInvitePage.jsx) (`INVITE_PATH` in [utils/invitation.js](../src/utils/invitation.js)) |
| `OAUTH2_SUCCESS_PATH` (`/`), `OAUTH2_FAILURE_PATH` (`/login`) | `HomeRedirect`, `LoginPage` |
| notification email paths: `/workspaces/{workspaceId}/projects/{projectId}[/tasks/{taskId}]`, `…/chat?channelId=&messageId=`, `/settings` | numeric workspace ids redirect to the slug |
| GitHub and Slack OAuth redirect URIs | `/integrations/github/callback`, `/integrations/slack/callback` |

## 10. Compatibility

- **The frontend and backend are deployed separately.** A frontend change that needs a new endpoint or field must wait for, or ship with, the backend change. Code that is built from a contract before the backend exists must say so in its feature document.
- **Deprecated fields.** A task has `assigneeIds` (an array). `assigneeId` is a deprecated compatibility field; new code uses the array.
- **Read-only and lifecycle states** come from response fields (`readOnly`, `archivedAt`, `status`), not from the UI's own rules.
- **When a backend contract changes,** update the matching API module and the feature document in the same PR. Link the backend document; don't copy it.
