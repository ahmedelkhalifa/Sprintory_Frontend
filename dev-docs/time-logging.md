# Time logging (PMP-145; backend PMP-49 / PMP-144)

Summary of the backend's `docs/time-logging-docs.md` (branch `features/time-logging-pmp-49`, PR #35, **not in the
backend's main yet**; as of 28 Nov 2026, after its review follow-up), for the frontend. API in
[timeEntriesApi.js](../src/api/timeEntriesApi.js), pure helpers in [utils/timeLog.js](../src/utils/timeLog.js) and
`validateTimeEntry` in [utils/validation.js](../src/utils/validation.js), screens in
[src/components/timelog/](../src/components/timelog/).

## What it is

A person logs work on a task or a subtask: whole **minutes** (1–1440) on a **work date**, with an optional plain-text
**note** (at most 500 characters). Each person sees only **their own** entries; everyone in the project sees the
task's **totals** (all authors). No timer, approval, estimate comparison, other people's lists or reports in this
story (reading everyone's entries is PMP-50: [time-reporting.md](time-reporting.md)).

## Endpoints

| Method | Path | Answer |
| --- | --- | --- |
| POST | `/tasks/{taskId}/time-entries` | `201` entry |
| PUT | `/time-entries/{entryId}` | `200` entry (replaces every field: send all; no `note` clears it) |
| DELETE | `/time-entries/{entryId}` | `204` (soft; a second delete is `404`; no restore) |
| GET | `/tasks/{taskId}/time-entries?mine=true` | `200` plain array of own entries, newest work day first (`mine=false` is `400`) |
| GET | `/tasks/{taskId}/time-summary` | `200` summary |

```jsonc
// body (POST / PUT): never a project or user id; the server takes them from the task and the login
{ "workDate": "2026-11-28", "minutes": 90, "note": "Implemented validation" }   // note: null = none
// entry
{ "id": 73, "taskId": 42, "workDate": "2026-11-28", "minutes": 90, "note": "…", "createdAt": "…Z", "updatedAt": "…Z" }
// summary: totals in minutes, worked out on each request; a subtask's subtasksMinutes is 0
{ "ownMinutes": 120, "subtasksMinutes": 90, "totalMinutes": 210, "canLog": true, "today": "2026-11-28" }
```

- A parent's list has only the entries on the parent itself; its summary adds its subtasks' time.
- `canLog` = `LOG_TIME` (every role but Viewer), a project member, and neither the project (completed / archived) nor
  the workspace read-only. Editing and deleting also need the entry to be **your own**, even for a Project Manager or
  a workspace admin. A workspace admin outside the project gets `404` (stricter than the task endpoints, on purpose).
- `today` is the server's day. The backend takes the server's today, earlier days and the server's tomorrow (time-zone
  grace) and refuses later ones.
- **Daily cap:** 24h per author, per work date, per **workspace** (all its projects). There is no balance endpoint.

| Status | Code | When |
| --- | --- | --- |
| 400 | `INVALID_TIME_ENTRY` | bad duration, note too long, bad / missing work date, `mine=false`: **one message, no `fieldErrors`** |
| 400 | `BAD_REQUEST` | malformed JSON, minutes that aren't a whole number, a malformed date |
| 403 | `ACCESS_DENIED` | a Viewer logging, or someone else's entry |
| 404 | `RESOURCE_NOT_FOUND` | missing / deleted / inaccessible task or entry |
| 409 | `TIME_DAILY_LIMIT_EXCEEDED` | "Total for this day would exceed 24 hours." |
| 409 | `CONFLICT` / `WORKSPACE_ARCHIVED` | completed or archived project ("Time entries are read-only when the project is completed or archived.") / archived workspace |

History: `TIME_ENTRY_ADDED` (newValue `1h 30m on 2026-11-28`), `TIME_ENTRY_CHANGED` (old → new, `(note changed)` when
only the note changed), `TIME_ENTRY_DELETED` (oldValue). `field` is null, `refId` is the entry (not a task); never the
note itself. A subtask's entries go into the subtask's own history.

## How the frontend does it

- **Typing a duration:** `parseDuration` reads `1h 30m`, `1h30m`, `90m`, `2h`, `1.5h` as minutes. A bare `90` asks for
  a unit; `0.01h` (0.6 of a minute) is refused, never rounded; `0m` and over 24h are refused. Shown with `formatMinutes`
  (`1h 30m`, `1h`, `20m`, `0m`), which now lives in [utils/format.js](../src/utils/format.js).
- **The day:** `localIsoDate()` is the user's own calendar day (never `toISOString`); it is the default and the date
  input's `max`.
- **One window** for every place, [LogTimeDialog](../src/components/timelog/LogTimeDialog.jsx): Time spent ("That's
  1h 30m"), Date, Note with a counter. `validateTimeEntry` runs first, so a refused input sends nothing; the backend's
  refusals (the daily cap, a read-only project) show above the buttons and what was typed stays.
- **Task and subtask pages:** a Time tracking panel under Details ([TaskTimeSection](../src/components/timelog/TaskTimeSection.jsx)):
  the total (a parent's split into own · subtasks), Log time, and the caller's own entries with edit / delete (delete
  asks with `ConfirmDialog`). The note is plain React text.
- **Task drawer** (opened from a Board card or a Backlog row): the total and Log time
  ([TaskTimeSummary](../src/components/timelog/TaskTimeSummary.jsx)). **Backlog row menu:** Log time, for people with
  `LOG_TIME` in a writable project, then a snackbar ("Logged 30m on TLG-2.").
- **Nothing is counted in the frontend.** Every write fires `TIME_LOGGED` (`{ taskId, parentTaskId }`); open panels
  for that task or its parent load again ([useTimeLogged](../src/hooks/useTimeLogged.js)), and the page's history
  reloads.

## Not done yet

- The backlog menu can't tell a completed project (no project status in the frontend yet, PMP-63): its window shows
  the backend's `409` message instead. The task page's panel follows `canLog`, so it already hides Log time there.
