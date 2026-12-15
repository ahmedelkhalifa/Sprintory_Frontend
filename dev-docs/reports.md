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
  both dates or neither. Laid out in three rows (14 Dec 2026), one column on phones:
  1. [ProgressSummary.jsx](../src/components/reports/ProgressSummary.jsx): the overall donut (`percentComplete` in the
     middle, its `percentBasis` under it) with the status table, and "Needs attention", the three risks with their
     counts ("None" at 0). The links go to the Backlog (Scrum) or Board (Kanban) with `?overdueOnly=true` /
     `?blockedOnly=true` plus active sprint/milestone filters (resetting any prior filters via `EMPTY_TASK_FILTERS`),
     and to `…/timeline` for schedule conflicts.
  2. By type, By priority and By assignee ([BreakdownCard.jsx](../src/components/reports/BreakdownCard.jsx)): a part is
     as long as its `totalTasks` and solid up to its `doneTasks`; the table has done / total tasks, the percent and,
     where there's room, done / total points. Pointing at a part or a row shows its numbers in the middle. People's
     colors come from `chart.people` in the backend's order, Unassigned is gray, people past the eighth share one
     "Others" part, and a table of more than nine rows folds to eight behind "Show all N".
  3. Created vs completed, beside the three most urgent open milestones (overdue first, then the nearest target;
     reached ones left out) and "View all N milestones" to the Overview's Milestones section
     (`…/projects/:id#milestones`).

  **Donut or bars.** A two-icon switch at the end of the filters (Donut charts / Bar charts) redraws the four rings as
  bars: the completion as one thick bar of the stages (2px gaps) with the percent over it and the status table under
  it, and each breakdown as one list ([BreakdownBars.jsx](../src/components/reports/BreakdownBars.jsx)) whose bars
  are as long as their tasks on the card's own scale (`breakdownBars`), solid as far as they're done, with the numbers
  on the same row (no "Others": everyone has a row). Donuts are the default; the choice is each person's, kept in
  localStorage (`sprintory.progressChart`, `loadProgressChart` / `saveProgressChart`), not in the url, and the export
  doesn't change.
- **Sprint** ([SprintView.jsx](../src/components/reports/SprintView.jsx)): loads active sprints (`listSprints`) and
  paginated ended sprints (`listEndedSprints`, newest first, with a "Load older sprints" option), defaults to the
  last ended sprint (else the active sprint), and keeps `?sprintId=` in the URL. The sprint's name is the title and the
  picker ([SprintPicker.jsx](../src/components/reports/SprintPicker.jsx); ‹ › go to the older / newer sprint), with its
  state, dates and how it ended ("Ended Dec 11, 13 days early", or the days left) under it and Burndown, Velocity and
  Export beside it. Then one panel ([SprintOutcome.jsx](../src/components/reports/SprintOutcome.jsx)): the goal with its
  outcome (Met / Partly met / Not met) or the cancel reason beside the completion (big percent, done / carried-over bar
  and legend, one line on scope changes); then the tasks as tabs (All, Done, Carried over or Not done yet, Removed,
  Added after start) over a table ([SprintTasks.jsx](../src/components/reports/SprintTasks.jsx)), three short lines per
  task when it's narrow. The table has the **Assignee** but no status at the end and no type: the report's
  `Item` carries neither a task's final status nor its type. Wording in [sprintReport.js](../src/utils/sprintReport.js)
  (`sprintEndText`, `sprintCompletion`, `sprintOutcomeParts`, `sprintScopeText`, `sprintTaskTabs`).
- **Workload history** ([WorkloadHistoryView.jsx](../src/components/reports/WorkloadHistoryView.jsx)): the title with the
  weeks, Workload and Export on its line, and the dates shown with "from the allocations as they are now" under it. The
  weeks ([WeeksRange.jsx](../src/components/reports/WeeksRange.jsx)) are one button: the last 8 complete weeks (the
  server's default, no dates in the url), 12 or 26, or custom dates sent on Apply, none after the current week's Sunday.
  Then one line (`overallocatedPeople`: "1 person over 100% in at least one week"; with scope `OWN` the caller's
  average, weeks over and highest week) and the Workload page's table
  ([WorkloadTable.jsx](../src/components/workload/WorkloadTable.jsx), fed by `historyTable`): bars per run of equal weeks,
  `averageWeekly` and `overallocatedWeeks` under each name and `highest` on hover, "(left)" and gray for a former
  member. More than about eight weeks scroll sideways inside the table, which opens on the latest; a long team scrolls in
  it too.
