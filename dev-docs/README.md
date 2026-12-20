# Backend contract summaries (frontend view)

Short summaries of the backend API contracts, for whoever works on the frontend (people and Claude).
**Source of truth:** `sprintory_backend/docs/*.md`. Each summary matches its backend doc as of its own date (workspaces, teams and roles as of 24 Oct; tasks, comments, mentions, history, board, chat and notifications as of 6 Nov; attachments as of 7 Nov; sprints and the project charter as of 9 Nov; retrospectives and their notifications as of 25 Nov; task dependencies as of 24 Nov; the timeline, task dates and milestones in the schedule as of 27 Nov; milestones, time logging and velocity as of 28 Nov; burndown as of 1 Dec; time reporting as of 2 Dec; allocations as of 4 Dec (contract before the code); workload as of 5 Dec; project health as of 9 Dec (contract before the code); report exports as of 10 Dec; integrations as of 11 Dec (contract before the code); avatars, logos and project files as of 15 Dec; Slack as of 16 Dec; suggested priorities as of 19 Dec). When a backend doc changes, update the matching file here in the same PR.

| File | Covers | Backend doc |
| --- | --- | --- |
| [workspaces.md](workspaces.md) | workspaces, members, invitations, archive/delete | `workspaces-docs.md` |
| [teams.md](teams.md) | teams and team members | `teams-docs.md` |
| [projects.md](projects.md) | projects (key, description, settings), project members, adding a team (its old "assumed archive" part is replaced by project-lifecycle.md) | `projects-docs.md` |
| [roles.md](roles.md) | workspace and project roles, permissions, role endpoints | `roles-docs.md` |
| [tasks.md](tasks.md) | tasks, subtasks, descriptions with @mentions, comments, history and the board | `tasks-docs.md`, `board-docs.md`, `mentions-docs.md`, `comments-docs.md`, `task-history-docs.md` |
| [sprints.md](sprints.md) | sprints: planning, capacity suggestion and availability, start, close, scope changes; the Backlog, Board and Sprints tabs | `sprints-docs.md` |
| [burndown.md](burndown.md) | the burndown chart in Reports and the report cards, the board's View burndown link | `burndown-docs.md` §3, §7.1, §7.2 |
| [velocity.md](velocity.md) | the velocity chart in Reports: committed / completed points per sprint and the average | `burndown-docs.md` §4 |
| [milestones.md](milestones.md) | project milestones: target dates, progress, linking top-level tasks, soft delete and restore | `milestones-docs.md` |
| [retrospectives.md](retrospectives.md) | sprint retrospectives: cards, votes, actions, closing (**backend on its branch, not in main yet**) | `retrospectives-docs.md` |
| [dependencies.md](dependencies.md) | task dependencies: blocks / blocked by, cycles, the Blocked mark and filter, the move warning | `dependencies-docs.md` |
| [schedule.md](schedule.md) | the Timeline (Gantt) tab and task start / due dates: bars, arrows, milestones, conflicts, filters | `schedule-docs.md` |
| [time-logging.md](time-logging.md) | logging work time on tasks and subtasks: own entries, totals, the daily 24h cap | `time-logging-docs.md` |
| [time-reporting.md](time-reporting.md) | time reports: a task's "All entries" and the Reports → Time page (per person, by task / by day, filters, totals) for managers; "My time" for everyone else | `time-reporting-docs.md` |
| [report-exports.md](report-exports.md) | PDF and CSV exports of the six reports: the Export button, what each report sends, file names, limits and errors | `report-exports-docs.md` (PMP-180) |
| [allocations.md](allocations.md) | allocations: planned share of full time per project and task, the Team capacity card, the Allocations page, the dialog's total and warnings | `allocations-docs.md` |
| [workload.md](workload.md) | workload: each person's total share per week or day across active projects, overallocation warnings, rebalancing links, the Team capacity card's workload part | `workload-docs.md` |
| [project-health.md](project-health.md) | project health: the Overview's Project health card (label, four signals, reasons) and the labels on the project lists | `project-health-docs.md` |
| [integrations.md](integrations.md) | GitHub (connect repositories, auto-move, links on tasks, the board's PR badge) and iCal calendar feeds (personal and per project) | `integrations-docs.md` |
| [slack.md](slack.md) | Slack: connecting up to five channels per project, their switches, copying new project files to them, test messages, reconnecting | `slack-docs.md` |
| [assistant.md](assistant.md) | the Assistant: insights on the Overview and the Assistant page, the Why? panel, dismiss and undo | `ai-docs.md` |
| [suggested-priorities.md](suggested-priorities.md) | the Assistant's suggested priorities: the Priorities section, the Backlog's hints and "Sort by suggested order" | `ai-docs.md` §12 (PMP-197) |
| [project-lifecycle.md](project-lifecycle.md) | completing, archiving, restoring and reopening a project, read-only states, Won't do, the frozen closure summary, the handover export | `PMP186_Project_Lifecycle_Docs.md` (PMP-63 / PMP-186) |
| [jira-import.md](jira-import.md) | one-time Jira CSV migration, preview, mapping, permissions and rollout | `jira-import-docs.md` |
| [project-files.md](project-files.md) | the project's Files tab: upload, search, rename, delete, attach a file to tasks or a sprint without uploading it again | `project-files-docs.md` |
| [images.md](images.md) | user avatars, project and workspace logos: fixed addresses per id, upload with a square crop, remove | `images-docs.md` |
| [attachments.md](attachments.md) | files on tasks and subtasks: upload, preview, download, delete (**backend not built yet**) | `attachments-docs.md` |
| [charter.md](charter.md) | the project charter: goals, scope, stakeholders, history (Charter tab) | `project-charter-docs.md` |
| [chat.md](chat.md) | the project chat (WebSocket / STOMP) and the workspace Chats page | `project-chat-docs.md` |
| [proposals.md](proposals.md) | applying the assistant's proposals: the ProposalCard, Apply / Cancel, confirmations, batches, Open in form, Apply on insight actions | `ai-docs.md` §7, §15 (PMP-200) |
| [assistant-chat.md](assistant-chat.md) | the Assistant's chat (conversations, safe Markdown answers, proposal cards) and progress summaries (Project / Sprint / Weekly, Copy, the Overview preview) | `ai-docs.md` §14 (PMP-199) |
| [assistant-chat.md](assistant-chat.md) | the Assistant's chat (conversations, safe Markdown answers, proposal cards) and progress summaries (Project / Sprint / Weekly, Copy, the Overview preview) | `ai-docs.md` §14 (PMP-199) |
| [ai.md](ai.md) | the AI assistant foundation: Workspace settings → Assistant (switch, monthly token limit, usage) and the four shared AI error codes | `ai-docs.md` §6, §7, §11 (PMP-196) |
| [audit-log.md](audit-log.md) | the workspace audit log (admins only, read-only) | `audit-log-docs.md` |
| [search.md](search.md) | universal search (top bar and `/search` page) | `search-docs.md` |
| [notifications.md](notifications.md) | the bell, its live stream, preferences, watching a task | `notifications-docs.md` |

Auth (`/auth/**`, cookies, refresh) is summarized in [CLAUDE.md](../CLAUDE.md); full details are in `sprintory_backend/docs/auth-endpoints.md`.

---

## Shared rules

- **Base path** `/api/v1` (`VITE_API_URL` already includes it). JSON in camelCase. Every endpoint needs the `access_token` cookie unless noted otherwise.
- **Ids in paths are numeric** (`WorkspaceResponse.id`, not the slug). A non-number gets `400 BAD_REQUEST` "Invalid value for '…'".
- **Error shape:** `{ timestamp, status, code, message, path, fieldErrors? }`. Branch on `code`, never on `message`. Messages are safe to show. `VALIDATION_ERROR` has `fieldErrors` like `{ "name": "must not be blank" }` or `{ "emails[1]": "..." }`.
- **404 vs 403:** if you can't see something you get `404`, exactly as if it didn't exist (this is on purpose). If you can see it but aren't allowed to change it, you get `403 ACCESS_DENIED`. In the frontend, `WorkspaceAccessGuard` / `ProjectAccessGuard` ([ResourceAccessGuard.jsx](../src/components/general/ResourceAccessGuard.jsx)) turn a `404` on the workspace or project into one "not found" screen, so the pages under them never see it.
- **Archived workspace:** everything can still be read, but every change returns `409 WORKSPACE_ARCHIVED`. Hide change controls when `WorkspaceResponse.archivedAt` is set.
- **Hiding controls is only for usability.** The backend enforces every rule anyway.
- Any endpoint can return `500 INTERNAL_ERROR` ("Something went wrong. Please try again.").

### Pagination and search

Used by every list that can grow: workspace members, teams, team members, projects, project members. (`GET /workspaces` itself is **not** paginated.)

| Param | Default | Rules |
| --- | --- | --- |
| `page` | `0` | 0-based; negative is treated as 0 |
| `size` | `20` | capped at `100` |
| `q` | none | case-insensitive "contains"; blank = no search. Each list says what it matches |
| `sort` | — | ignored; each list has a fixed order |

```jsonc
// PageResponse<T>
{ "content": [/* T */], "page": 0, "size": 20, "totalElements": 37, "totalPages": 2 }
```

A page past the end returns `200` with empty `content`. `totalElements` counts only what the caller may see. In the frontend, start from `EMPTY_PAGE` in [src/utils/page.js](../src/utils/page.js).

### Error codes across these areas

| Code | Status | Typical cause |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | body breaks a field rule; see `fieldErrors` |
| `BAD_REQUEST` | 400 | malformed JSON, non-numeric id, or "Some users are not members of this workspace." / "Team not found in this workspace." |
| `INVALID_PROJECT_ROLES` | 400 | empty role set, Viewer combined with another role, or a role the template doesn't offer |
| `AUTHENTICATION_ERROR` | 401 | no valid access cookie; [client.js](../src/api/client.js) refreshes and retries |
| `ACCESS_DENIED` | 403 | can see it, but missing the role/permission |
| `RESOURCE_NOT_FOUND` | 404 | doesn't exist, or the caller can't see it |
| `CONFLICT` | 409 | team name already taken in the workspace (or a rare workspace slug race; retrying works) |
| `WORKSPACE_ARCHIVED` | 409 | any change in an archived workspace |
| `WORKSPACE_NOT_ARCHIVED` | 409 | deleting a workspace that isn't archived |
| `LAST_WORKSPACE_ADMIN` | 409 | would leave a workspace without an admin |
| `LAST_PROJECT_MANAGER` | 409 | would leave a project without a Project Manager (on leaving a workspace, the message names the projects) |
| `SERVICE_UNAVAILABLE` | 503 | invitation email couldn't be sent; nothing was kept, retry the whole list |

---

## Frontend status and gaps

Where the frontend is behind these contracts. Fix them, then update this table.

| Gap | Contract | Affects |
| --- | --- | --- |
| Attachments are built from the contract, but the backend (PMP-141) isn't: until it is, the section on every task page shows a load error. Which history value holds the file name is assumed | [attachments.md](attachments.md) | [TaskAttachments](../src/components/tasks/attachments/TaskAttachments.jsx), `historyLine` in [utils/task.js](../src/utils/task.js) |
| Retrospectives are built from the contract with a fake backend; the real one (PMP-147, branch `features/retrospectives`) isn't in its main, so nothing is tested against it yet. Without it no sprint has a retro button | [retrospectives.md](retrospectives.md) | [src/components/retro/](../src/components/retro/) |
| A retro card that someone deletes while its author is editing it disappears with the next load, and the edit with it | [retrospectives.md](retrospectives.md) | [RetroCard](../src/components/retro/RetroCard.jsx) |
| The audit log has no label or filter for `SPRINT_COMPLETED` / `SPRINT_CANCELLED` (they show with a name made from the code) | [audit-log.md](audit-log.md) | [constants/audit.js](../src/constants/audit.js) |
| A description's mentions show the label stored in the text, which can be out of date after a rename: the task response has no `mentions` list (comments and chat messages have one). Backend: please add it | [tasks.md](tasks.md#descriptions-and-mentions-real-backend-pmp-136-docsmentions-docsmd) | [TaskDescription](../src/components/tasks/TaskDescription.jsx) |
| Deleted tasks can only be restored right after the delete (the Undo snackbar): the backend has no list of deleted tasks | [tasks.md](tasks.md#tasks-real--the-parts-the-frontend-uses) | [UndoDeleteProvider](../src/context/UndoDeleteProvider.jsx) |
| Notifications: no full notifications page (the bell has "Load more" only) and no workspace filter; a subtask's page has no Watch toggle. | [notifications.md](notifications.md) | [NotificationBell](../src/components/layouts/NotificationBell.jsx) |
| Time reports (PMP-50): the "under 2 seconds with 5,000 entries" criterion still has to be measured on the integrated page | [time-reporting.md](time-reporting.md) | [TimeView](../src/components/reports/TimeView.jsx), [TaskAllEntries](../src/components/timelog/TaskAllEntries.jsx) |
| Workload (PMP-53): the page timings (30 members, 8 weeks under 2 s, 62 days under 3 s) still have to be measured with the real backend | [workload.md](workload.md) | [src/components/workload/](../src/components/workload/) |
| Project health (PMP-184) is built from the contract, but the backend (PMP-183) isn't: until it is, the Overview's Project health card shows a load error and the project lists show no labels. The "1,000 tasks under 1 s" check waits for it | [project-health.md](project-health.md) | [src/components/health/](../src/components/health/) |
| Integrations (PMP-190) are built from the contract, but the backend (PMP-189) isn't: until it is, Settings > Integrations shows a load error, tasks show no GitHub section and the Calendar feeds settings fail to load. Checked against a stand-in only | [integrations.md](integrations.md) | [src/components/integrations/](../src/components/integrations/), [GitHubCallbackPage](../src/pages/integrations/GitHubCallbackPage.jsx) |
| Slack (R28): the backend is in its main now, but the pages were checked against a stand-in only; the real sign-in needs an https frontend | [slack.md](slack.md) | [SlackSettingsCard](../src/components/integrations/SlackSettingsCard.jsx), [SlackCallbackPage](../src/pages/integrations/SlackCallbackPage.jsx) |
| Assistant chat and summaries (PMP-199): Apply / Cancel on proposal cards are disabled until PMP-200; answers arrive whole (no streaming) | [assistant-chat.md](assistant-chat.md) | [src/components/assistant/chat/](../src/components/assistant/chat/), [src/components/assistant/summary/](../src/components/assistant/summary/) |
| The Assistant (PMP-194) has no production rules on the backend yet, so it always shows its empty state; the filled lists were checked with a local test rule only | [assistant.md](assistant.md) | [src/components/assistant/](../src/components/assistant/) |
| Suggested priorities (PMP-197): the backend is on its branch `features/suggested-priorities-spr-45`, not in main yet. Until it is, the Priorities section shows a load error and the Backlog has no hints. Not checked in a browser yet | [suggested-priorities.md](suggested-priorities.md) | [PrioritySection](../src/components/assistant/PrioritySection.jsx), [useSuggestedPriorities](../src/components/backlog/useSuggestedPriorities.js) |
| Project lifecycle (PMP-63 / PMP-186) is built from the contract; nothing is checked in a browser against the real backend yet, nor the handover on S3. The backend has no GitHub webhook / iCal yet (nothing to do here). A project can no longer be deleted: the old assumed Delete is gone | [project-lifecycle.md](project-lifecycle.md) | [src/components/projects/](../src/components/projects/), [src/components/closure/](../src/components/closure/) |
| No UI for removing a workspace member or leaving a workspace (changing the workspace role is done: the Members page) | [roles.md](roles.md#endpoints) | `workspacesApi.js`, [WorkspaceMembersPage](../src/pages/workspace/WorkspaceMembersPage.jsx) |
