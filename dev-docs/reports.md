# Reports: Progress, Sprint, and Workload history (R22, PMP-55)

Summary of the backend's `docs/reports-docs.md` (backend task PMP-177), for the frontend. API in
[reportsApi.js](../src/api/reportsApi.js), pure helpers in [utils/progressReport.js](../src/utils/progressReport.js),
[utils/sprintReport.js](../src/utils/sprintReport.js) and [utils/workloadHistory.js](../src/utils/workloadHistory.js),
screens in [src/components/reports/](../src/components/reports/).

## What it is

Three read-only project reports added alongside Burndown, Velocity and Time under `…/reports`:

- **Progress** (`…/reports/progress`, Scrum and Kanban): overall completion (`POINTS` when any top-level task in
  the filter scope has story points, else `TASKS`), breakdowns by type, priority and assignee (with `Unassigned`),
  milestones with progress and status (`REACHED`, `OVERDUE`, `UPCOMING`, `EMPTY`), risk counts (`overdueTasks`,
  `blockedTasks`, `scheduleConflicts`), and a weekly created-vs-completed trend chart.
- **Sprint** (`…/reports/sprint`, Scrum only): single-sprint outcome for any started sprint (`ACTIVE`, `COMPLETED`,
  `CANCELLED`; `PLANNED` returns `409 CONFLICT`), with committed, added, removed, completed, carried-over / not-done
  and completion percentage metrics, goal outcome or cancellation reason, and grouped task lists (`completed`,
  `carriedOver` / `notDone`, `removed`, `addedAfterStart`, with `deleted: true` items rendered without links).
- **Workload history** (`…/reports/workload-history`, Scrum and Kanban): past weekly allocation grid (Monday–Sunday)
  computed from current project allocations, showing each person's overallocated weeks, weekly average, highest
  week, and per-week breakdown (`thisProject`, `otherProjects`, `total`, `level`, `peakDates`).

All totals, percentages, buckets and risk counts are computed by the backend; reports reload when the window regains
focus (`useReloadOnFocus`).

## Who sees it

| Report | Permission / role | Access notes |
| --- | --- | --- |
| `GET /projects/{projectId}/reports/progress` | `VIEW_WORK` (project members) | `403 ACCESS_DENIED` for workspace admins outside the project |
| `GET /sprints/{sprintId}/report` | `VIEW_WORK` (project members) | Scrum only; `409 CONFLICT` if the sprint is `PLANNED` |
| `GET /projects/{projectId}/reports/workload-history` | `ALLOCATION_VIEW_ALL` (`scope: "ALL"`) or `ALLOCATION_VIEW_OWN` (`scope: "OWN"`) | `403 ACCESS_DENIED` for Viewers; `404 RESOURCE_NOT_FOUND` for workspace admins outside the project |

## Endpoints

| Method | Path | Function | Query / Notes |
| --- | --- | --- | --- |
| GET | `/projects/{projectId}/reports/progress` | `getProgressReport` | `from?`, `to?` (both or neither, ≤ 366 days; default last 30 days ending `today`), `sprintId?` (Scrum), `milestoneId?` |
| GET | `/sprints/{sprintId}/report` | `getSprintReport` | Started sprints only; `live: true` while `ACTIVE` |
| GET | `/projects/{projectId}/reports/workload-history` | `getWorkloadHistoryReport` | `from?`, `to?` (both or neither, snapped to Mon–Sun, ≤ 26 weeks, no future weeks; default last 8 complete weeks) |

## How the frontend does it

- **Report cards** ([reportList.js](../src/components/reports/reportList.js), [ReportsTab.jsx](../src/components/reports/ReportsTab.jsx)):
  `reportsFor(project.template, project)` filters out `scrumOnly` reports (`sprint`, `burndown`, `velocity`) in Kanban
  and hides `workload-history` when `canSeeWorkload(project)` is false.
- **Progress** ([ProgressView.jsx](../src/components/reports/ProgressView.jsx), [ProgressTrendChart.jsx](../src/components/reports/ProgressTrendChart.jsx),
  [DonutChart.jsx](../src/components/reports/DonutChart.jsx), [ProgressDateRange.jsx](../src/components/reports/ProgressDateRange.jsx)):
  keeps `from`, `to`, `sprintId` and `milestoneId` in the URL query string; the date box sends a range only on Apply,
  both dates or neither. The cards (redesigned 11 Dec 2026; since 12 Dec a grid from `lg`: overall | Milestones,
  By type and By priority | By assignee, Created vs completed at full width; one column below `lg`): the overall donut
  (`percentComplete` in the middle, its `percentBasis` under it; To do in amber, `chart.todo`) with the status table.
  Under the filters (since 14 Dec 2026), "Needs attention": each risk a colored dot and link ("1 overdue task" red,
  "1 blocked task" orange, "1 schedule conflict" purple; a green "No risks found" when there are none). The links go to the Backlog (Scrum) or Board
  (Kanban) with `?overdueOnly=true` / `?blockedOnly=true` plus active sprint/milestone filters (resetting any prior
  filters via `EMPTY_TASK_FILTERS`), and to `…/timeline` for schedule conflicts (a risk at 0 isn't listed); By type and
  By priority donuts (done / total tasks); Created vs completed. The side cards: Milestones, kept short (since 14 Dec
  2026): a summary line ("10 milestones · 2 overdue · 5 on track · 3 done"; `UPCOMING` counts as on track, `EMPTY` as
  "without tasks"), the three most urgent open milestones (overdue first, then the nearest target; reached ones left
  out; the backend has no "at risk" for a milestone), one line each (name, status · target date, done / total in a
  tooltip), and "View all N milestones →" to the Overview's Milestones section (`…/projects/:id#milestones`); and By assignee as a donut of each
  person's tasks (colors from `chart.people` in the backend's order, Unassigned gray, people past the eighth folded
  into one "Others" part) beside done / total tasks · done / total points. Upcoming milestones are gray words, not blue, so they don't
  look like links.
- **Sprint** ([SprintView.jsx](../src/components/reports/SprintView.jsx)): loads active sprints (`listSprints`) and
  paginated ended sprints (`listEndedSprints`, newest first, with a "Load older sprints" option), defaults to the
  last ended sprint (else the active sprint), and keeps `?sprintId=` in the URL. Redesigned 12 Dec 2026, flat on the
  page with no cards: a picker (‹ sprint and dates ›, the arrows go to the older / newer sprint) with Burndown and
  Velocity links; the sprint's name as the page title (`ownTitle`), its state, dates and how it ended ("Ended Dec 11,
  13 days early", or the days left); then the goal with its outcome (Met / Partly met / Not met) or the cancel reason
  beside the completion (big percent, done / carried-over bar and legend, one line on scope changes); then the tasks
  as tabs (All, Done, Carried over or Not done yet, Removed, Added after start) over a table, three short lines per
  task on phones. The table shows **Assignee** where the design has "Status at end", and no type square: the report's
  `Item` carries neither a task's final status nor its type. Wording in [sprintReport.js](../src/utils/sprintReport.js)
  (`sprintEndText`, `sprintCompletion`, `sprintOutcomeParts`, `sprintScopeText`, `sprintTaskTabs`).
- **Workload history** ([WorkloadHistoryView.jsx](../src/components/reports/WorkloadHistoryView.jsx)): defaults to the
  last 8 complete weeks with presets for 8 / 12 / 26 weeks, blocks dates beyond the current week's Sunday, shows the
  "Based on allocations as they are now." notice with a link to `…/workload`, and dims `(former member)` rows.