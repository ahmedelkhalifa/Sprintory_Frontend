# Time reporting (PMP-50; backend R19)

Summary of the backend's `docs/time-reporting-docs.md` (builds on PMP-49, see [time-logging.md](time-logging.md);
migration V24 adds an index, no new table or write endpoint), for the frontend. API in
[timeEntriesApi.js](../src/api/timeEntriesApi.js) (`getTaskTimeReport`, `getProjectTimeReport`), pure helpers in
[utils/timeReport.js](../src/utils/timeReport.js), screens in [src/components/reports/](../src/components/reports/)
(`TimeView`, `TimePreview`) and [src/components/timelog/](../src/components/timelog/) (`TaskAllEntries`).

## What it is

Read-only views of time entries. A manager (`TIME_VIEW_ALL`: Project Manager, Product Owner, Scrum Master) reads
everyone's entries of a task and a total per person; everyone reads their own time of the project ("My time").
Charts, export and workload are other stories (PMP-55, 56, 53).

## Endpoints

| Method and path | Answer |
| --- | --- |
| `GET /tasks/{id}/time-entries` (`?mine=true`, `?scope=mine`) | the own-entry array of PMP-49, unchanged |
| `GET /tasks/{id}/time-entries?scope=all&page=0&size=50` | report object; the task and its direct subtasks; `TIME_VIEW_ALL` only (else `403`) |
| `GET /projects/{id}/time-entries` | report object, filtered (below) |

`scope=all` is an opt-in to the new contract: the frontend sends it only for "All entries", never for the personal
list. Task `scope=all` covers all work dates (its total is the PMP-49 Logged total) and takes `page` and `size` only;
on a subtask it holds that subtask only.

Project query, all optional, ANDed: `userId` (managers pick one author, omitted = all; anyone else may only send their
own id, omitted = self, another id is `403`), `taskId` (exact task; a parent is **not** expanded to its subtasks),
`q` (literal substring of the task key or title, ≤ 255), `sprintId` (Scrum only; Kanban is `400`), `milestoneId`,
`from` / `to` (inclusive work dates; default `to - 13 days` .. server today), `page` (0-based), `size` (1–50, default
50). An inverted range is `400`. Foreign ids give an empty result, not an error. Sprint and milestone filters use the
task's **current** sprint / milestone (a subtask has its parent's): moving a task moves its past time with it.

```jsonc
{
  "entries": { "content": [{ "id": 73, "taskId": 42, "taskKey": "MOB-42", "taskTitle": "…",
                             "user": { "id": 8, "name": "Alex Smith" }, "workDate": "2026-11-28", "minutes": 90, "note": null }],
               "page": 0, "size": 50, "totalElements": 1, "totalPages": 1 },
  "totalMinutes": 90,
  "byUser": [{ "user": { "id": 8, "name": "Alex Smith" }, "totalMinutes": 90 }],
  "byTask": [{ "taskId": 42, "taskKey": "MOB-42", "taskTitle": "…", "totalMinutes": 90 }],
  "byDay": [{ "workDate": "2026-11-28", "totalMinutes": 90 }],
  "from": "2026-11-17", "to": "2026-11-30",   // null for a task report
  "canViewAll": true
}
```

- `entries.content` is newest work date first, then entry id descending. `byUser` is by name, `byTask` by key, `byDay`
  newest first. `totalMinutes` and every group array cover **all** matching entries, not the page; each group array
  sums to `totalMinutes`. `totalElements` counts individual logs.
- Empty result: empty arrays, `0`, `totalPages: 0`. A page past the end is empty but keeps the totals and
  `totalElements`.
- Excluded: soft-deleted entries and entries of soft-deleted tasks (a restored task brings its entries back).
- A removed user keeps their entries and shows by name for managers; a physically deleted account is `Deleted user`.
  Only this project's time, even for a manager who belongs to other projects.
- Errors: `400 BAD_REQUEST` (scope, date, paging, query, Kanban sprint filter), `403 ACCESS_DENIED`, `404
  RESOURCE_NOT_FOUND` (non-members, a workspace admin outside the project too). No new codes.
- Reports stay readable in COMPLETED / ARCHIVED projects and archived workspaces.

## How the frontend does it

- **Where:** Reports tab → **Time** card (opens in a new tab like the other reports), url `…/reports/time`. The Reports
  tab now exists in **Kanban** too, with the Time card only (`reportsFor` in
  [reportList.js](../src/components/reports/reportList.js): burndown and velocity are `scrumOnly`; a sprint report's url
  in Kanban goes back to the cards). The card previews the last 14 days' total.
- **One page, `TimeView`**, for "My time" and the manager view; the person selector shows only with `TIME_VIEW_ALL`
  (the project's `permissions`, never role names). A manager first sees **Time per person** (`byUser`); picking a person
  (or the selector) asks again with `userId`. The overview is requested **separately and always without `userId`**
  (size 1, only its totals are used), with the same filters, so the selector keeps everyone while a person is open; the
  chosen person stays in the selector even when the filters leave them without entries.
- **Dates** are always sent explicitly (`defaultTimeRange` = the user's own last 14 days via `localIsoDate`), because the
  server's "today" can be another day. An invalid or inverted range is not sent. Filters: period, person, task search
  (`q`, typed with a 300 ms pause), sprint (Scrum only; ended sprints too, `sprintFilterSprints`), milestone. Any filter
  change goes back to page 0.
- **Grouping** by task (default) or by day works on the **loaded entry page** (`groupTimeEntries`): every group of
  `byTask` / `byDay` is listed with its full total, and holds only the entries this page has of it; one with none here
  says "Its entries are on another page". Switching the grouping asks for nothing. Entries load 50 at a time (`Pager`);
  a note says so when there is more than one page. Nothing is ever summed in the frontend.
- **Task page:** with `TIME_VIEW_ALL` the Time tracking panel offers **Your entries / All entries**
  ([TaskTimeSection](../src/components/timelog/TaskTimeSection.jsx), [TaskAllEntries](../src/components/timelog/TaskAllEntries.jsx)):
  the total by everyone, a total per person, then every entry with person, day, duration, note and the task key (so a
  subtask's are recognizable), 50 per page. Everyone else has no such switch (and the backend answers `403`).
- **Own entries only** get the PMP-49 edit and delete (`useOwnEntryActions`: the same Log time window and delete
  question), when the caller has `LOG_TIME` and the workspace / project is neither archived nor completed. Nobody gets
  them on someone else's entry, a manager included. After a change the reports load again (`TIME_LOGGED`, window
  focus). A report entry doesn't say its parent task, so a subtask's parent panel in another tab loads again on focus.
- A note is plain React text. An empty result says "No time logged in this period."

## Not done / to measure

- The 2-second criterion for 5,000 entries (AC 21) has to be measured on the integrated page: the page asks for one
  detail request (50 entries) and, for managers, one size-1 overview request, in parallel.
- Backend: V24 and `TIME_VIEW_ALL` are on the backend's branch, not in its main yet (like PMP-49).
