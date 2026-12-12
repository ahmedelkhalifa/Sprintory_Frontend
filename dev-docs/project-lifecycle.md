# Project lifecycle (PMP-63 / PMP-186)

Frontend summary of the backend `PMP186_Project_Lifecycle_Docs.md`. Source of truth: that doc.

## State

`status`: `ACTIVE` | `COMPLETED` | `ARCHIVED`. Also `readOnly` (true when not active **or** the workspace is archived), `closedAt` (last time it left ACTIVE),
`archivedFrom`, `archiveReason`, `archivedAt` (null after a restore). `readOnly` doesn't replace permissions.
Frontend: `isProjectReadOnly`, `restoreTarget`, `hasClosureSummary` in [utils/project.js](../src/utils/project.js); everything that writes follows `writable` from `ProjectPage` (= not read-only).

List `GET /workspaces/{id}/projects`: default = active + completed; `showArchived=true` = all; `status=` = exactly one state (wins). The Projects page tabs All / Active / Completed / Archived and its "Show archived" switch use these.

## Lifecycle (needs `ARCHIVE_PROJECT`; 403 for a plain member, 404 not visible)

| Call | Body | Result |
| --- | --- | --- |
| `POST /projects/{id}/complete` | `{ openTasks: LEAVE_OPEN \| CLOSE_AS_WONT_DO, lessonsLearned? }` (≤ 10,000) | ACTIVE → COMPLETED, saves the closure summary |
| `POST /projects/{id}/archive` | `{ reason? }` (≤ 1,000) | ACTIVE / COMPLETED → ARCHIVED (no summary when ACTIVE) |
| `POST /projects/{id}/restore` | none | ARCHIVED → `archivedFrom` |
| `POST /projects/{id}/reopen` | none | COMPLETED → ACTIVE |

All answer 200 with the whole project. 409 `Complete the active sprint first.` (Scrum, complete / archive); 409 `Project is read-only.` for any write in a closed project
(`client.js` turns that into `PROJECT_STATE_STALE_EVENT`, which reloads the project). No project delete exists.

## Won't do

Task responses have `closedAsWontDo`. Shown with `WontDoMark`; the task stays in its column and is never Done or counted as completed. History: `FIELD_CHANGED`, `field: RESOLUTION`.
Reopening clears it.

## Closure summary (`VIEW_WORK`)

`GET /projects/{id}/closure-summary` (latest `{ id, summary }`, 404 if none), `…/closure-summaries` (ids, newest first), `…/closure-summaries/{id}`.
Immutable snapshot; page `…/closure` ([ClosureSummaryPage](../src/components/closure/ClosureSummaryPage.jsx)).

## Handover export (`ARCHIVE_PROJECT` + member + `VIEW_WORK`; completed projects only)

`POST /projects/{id}/handover-exports` (202), `GET …/handover-exports` (≤ 20), `GET …/{jobId}`, `GET …/{jobId}/download` (ZIP).
Job: `{ id, projectId, closureSummaryId, requestedBy, status: QUEUED|RUNNING|READY|FAILED|EXPIRED, requestedAt, readyAt, expiresAt, sizeBytes, error, downloadUrl }`.
Poll 3–5 s while pending (4 s here), stop on a final state or leaving the page. Download as a Blob through the client with the relative endpoint (never `downloadUrl`).
409 while another job is pending, or when the project isn't completed. Reopening invalidates packages; an archived project can't download until restored.

## Notifications and audit

Types `PROJECT_LIFECYCLE_CHANGED` (to other members), `PROJECT_HANDOVER_READY` / `PROJECT_HANDOVER_FAILED` (to the requester); the last two open `…/closure`.
Audit action `PROJECT_LIFECYCLE_CHANGED` (`status`, archive reason).
