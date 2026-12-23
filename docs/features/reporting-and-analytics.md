# Reporting, analytics and the project lifecycle

The Reports tab (Progress, Sprint, Burndown, Velocity, Time, Workload history), report exports, project health, and the project lifecycle with closure and handover.

**Requirements:** R17 burndown and velocity, R22 reports, R23 export, R24 dashboards (project health), R30 completion, archiving and handover. **Backend:** [reports-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/reports-docs.md), [burndown-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/burndown-docs.md) (burndown §3, velocity §4), [report-exports-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/report-exports-docs.md), [project-health-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-health-docs.md), [project-lifecycle-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-lifecycle-docs.md).
**Related:** [scheduling-and-time.md](scheduling-and-time.md) (Time report, workload) · [boards-and-sprints.md](boards-and-sprints.md) · [projects-and-permissions.md](projects-and-permissions.md)

## 1. Reports tab

| | |
| --- | --- |
| Route | `…/reports` (cards), `…/reports/:view` (one report, opened in a new tab) |
| Components | [src/components/reports/](../../src/components/reports/): `ReportsTab`, `reportList.js`, `ReportIllustrations`, `ReportHeader`, `ExportButton`, `useReloadOnFocus`, `useStartedSprints` |
| API | [reportsApi.js](../../src/api/reportsApi.js), [burndownApi.js](../../src/api/burndownApi.js), [velocityApi.js](../../src/api/velocityApi.js), [timeEntriesApi.js](../../src/api/timeEntriesApi.js), [exportsApi.js](../../src/api/exportsApi.js) |
| Charts | Recharts, with colours and sizes from the theme |
| Tests | `tests/reports.test.js`, `tests/burndown.test.js`, `tests/velocity.test.js`, `tests/timeReport.test.js`, `tests/workload.test.js`, `tests/reportExport.test.js` |
| Status | Implemented; the backend is in `main`. |

- **Which reports each project gets** comes from `reportsFor(template, project)`:

  | Project | Reports |
  | --- | --- |
  | Scrum | all six |
  | Kanban | Progress, Time and Workload history (`sprint`, `burndown` and `velocity` are `scrumOnly`) |
  | Viewers | no Workload history (`canView: canSeeWorkload`) |

- **The cards.** Each entry in [reportList.js](../../src/components/reports/reportList.js) has `id`, `title`, `description`, `Illustration`, `View`, `scrumOnly` and `canView`. A card shows a schematic picture of its chart (no data) and what the report is for. The grid has three cards to a row, fewer as the window narrows.
- **Not real-time.** Reports reload when the window regains focus (`useReloadOnFocus`).

| Report | View | What it shows |
| --- | --- | --- |
| Progress | [ProgressView](../../src/components/reports/ProgressView.jsx) | See the list below. |
| Sprint | [SprintView](../../src/components/reports/SprintView.jsx) | See the list below. |
| Burndown | [BurndownView](../../src/components/reports/BurndownView.jsx) | One started sprint's ideal and actual lines; Points / Tasks; a days menu; [BurndownSummary](../../src/components/reports/BurndownSummary.jsx) ("27 pts left"). The sprint is in `?sprint=` (the Board's View burndown link); unit and days are kept in localStorage. |
| Velocity | [VelocityView](../../src/components/reports/VelocityView.jsx) | Committed and completed points of the last 6 completed sprints, with the average line and a table view. The backend picks the sprints and computes the average, the same number sprint planning suggests as capacity. |
| Time | [TimeView](../../src/components/reports/TimeView.jsx) | See [scheduling-and-time.md §4](scheduling-and-time.md#4-time-reporting). |
| Workload history | [WorkloadHistoryView](../../src/components/reports/WorkloadHistoryView.jsx) | Past weekly allocations (default 8 complete weeks, max 26, no future weeks), `ALL` / `OWN` scope, [WeeksRange](../../src/components/reports/WeeksRange.jsx), the Workload page's table with each person's average and weeks over. |

**Progress** ([ProgressView](../../src/components/reports/ProgressView.jsx)):

- **Filters.** Dates, sprint and milestone ([FilterSelect](../../src/components/reports/FilterSelect.jsx), [ProgressDateRange](../../src/components/reports/ProgressDateRange.jsx)), all kept in the URL. Dates are sent only on Apply.
- **Summary panel** ([ProgressSummary](../../src/components/reports/ProgressSummary.jsx)):
  - a donut by points or tasks, beside its status table;
  - "Needs attention": overdue, blocked and schedule conflicts (`progressRiskRows`), linked to the Backlog, Board or Timeline.
- **Breakdowns.** By type, priority and assignee ([BreakdownCard](../../src/components/reports/BreakdownCard.jsx), [DonutChart](../../src/components/reports/DonutChart.jsx)). Past eight people the rest share one "Others" part.
- **Donuts or bars.** A switch draws all four as bars ([BreakdownBars](../../src/components/reports/BreakdownBars.jsx)); the choice is kept per person in localStorage.
- **Trend and milestones.** Weekly created-vs-completed bars ([ProgressTrendChart](../../src/components/reports/ProgressTrendChart.jsx)) and the three most urgent milestones ([ProgressMilestones](../../src/components/reports/ProgressMilestones.jsx)).

**Sprint** ([SprintView](../../src/components/reports/SprintView.jsx)):

- **One started sprint**, chosen with [SprintPicker](../../src/components/reports/SprintPicker.jsx) plus ‹ ›. It defaults to the last ended sprint, and `?sprintId=` is in the URL.
- **Outcome** ([SprintOutcome](../../src/components/reports/SprintOutcome.jsx)): the goal and its outcome, or the cancel reason, and the completion.
- **Tasks** ([SprintTasks](../../src/components/reports/SprintTasks.jsx)) in tabs: All, Done, Carried over, Removed, Added after start.

Helpers: [utils/progressReport.js](../../src/utils/progressReport.js), [utils/sprintReport.js](../../src/utils/sprintReport.js), [utils/workloadHistory.js](../../src/utils/workloadHistory.js), [utils/burndown.js](../../src/utils/burndown.js), [utils/velocity.js](../../src/utils/velocity.js).

## 2. Burndown and velocity previews

[BurndownPreview](../../src/components/reports/BurndownPreview.jsx) and [VelocityPreview](../../src/components/reports/VelocityPreview.jsx) are small versions of the charts. **No other file imports them today**; the report cards use the schematic pictures in [ReportIllustrations.jsx](../../src/components/reports/ReportIllustrations.jsx).

## 3. Report exports

- **Where.** Every report has an **Export** button ([ExportButton](../../src/components/reports/ExportButton.jsx)).
- **What it makes.** A PDF or CSV, or a ZIP when the report has several tables. The server makes the file with the report's current filters; each view passes its own filters to [exportsApi.js](../../src/api/exportsApi.js).
- **Saving.** The Blob is saved with `saveBlob` ([utils/download.js](../../src/utils/download.js)) only once it has fully arrived. The file name comes from `Content-Disposition`, or is `<KEY>_<report>_<date>`.
- **One at a time.** Each button runs one export at a time.
- **Refusals.** `413`, `429` and other refusals show a message, and nothing is downloaded. Helpers are in [utils/reportExport.js](../../src/utils/reportExport.js).

## 4. Charts

- All charts use **Recharts**, except the Timeline, which is custom code (see [scheduling-and-time.md](scheduling-and-time.md#1-timeline-gantt-and-task-dates)).
- People get colours from `theme.palette.chart.people`, in order.
- Done is green, in progress is blue, to do is light grey.

## 5. Permissions

| What | Rule |
| --- | --- |
| Progress, Sprint, Burndown, Velocity | anyone who can see the project's work |
| Time | everyone ("My time"); `TIME_VIEW_ALL` sees everyone |
| Workload history | `canSeeWorkload` (no Viewers), scope ALL or OWN |
| Export | the same as the report |

## 6. Project health

| | |
| --- | --- |
| Where | the Overview's [ProjectHealthCard](../../src/components/health/ProjectHealthCard.jsx) (top of the side column, members only), the label on the Projects list and on Home's project rows |
| Components | [src/components/health/](../../src/components/health/): `HealthLabel`, `HealthPill`, `SignalRow` |
| API | [projectHealthApi.js](../../src/api/projectHealthApi.js) |
| Hooks | [useProjectsHealth](../../src/hooks/useProjectsHealth.js) (one batch request after a list loads, `healthBatchIds`: 1–100 ids) |
| Helpers | [utils/projectHealth.js](../../src/utils/projectHealth.js) (`healthHeadline`, `healthSignalRows`) |
| Tests | `tests/projectHealth.test.js` |
| Status | Implemented; the backend is in `main`. |

**The backend decides and counts everything.**

- It picks the `label`: `AT_RISK`, `NEEDS_ATTENTION` or `HEALTHY`, or `COMPLETED` / `ARCHIVED` with `signals: null`.
- It counts every signal, and gives `reasons` as sentences, which the frontend shows in a tooltip.

**The card:**

- the most serious reason under the title (`healthHeadline`: "Alpha release is 2 days late", counted from the response's `today`);
- one row per signal, most serious first;
- each row links to the page that shows the problem: the Backlog or Board with `overdueOnly`, the Timeline, Workload, the burndown, or a milestone.

**Missing data:**

- `overallocatedPeople: null` (the caller is not PM, PO or SM) means the row is not shown at all, never shown as "None".
- A project missing from a batch answer shows no label.

**Reloads:** the card reloads when the window regains focus.

## 7. Project lifecycle, closure and handover

| | |
| --- | --- |
| Where | the project's ⋯ menu and Settings → Complete or archive; the page `…/closure` ([ClosureSummaryPage](../../src/components/closure/ClosureSummaryPage.jsx), `closurePath`) |
| Components | [ProjectStatusDialog](../../src/components/projects/ProjectStatusDialog.jsx), [ArchiveSection](../../src/components/projects/settings/ArchiveSection.jsx), [ProjectStateBanner](../../src/components/projects/ProjectStateBanner.jsx), [HandoverPanel](../../src/components/closure/HandoverPanel.jsx), [useHandoverExports](../../src/components/closure/useHandoverExports.js), [WontDoMark](../../src/components/tasks/WontDoMark.jsx) |
| API | lifecycle calls in [projectsApi.js](../../src/api/projectsApi.js), [closureApi.js](../../src/api/closureApi.js), [handoverApi.js](../../src/api/handoverApi.js) |
| Helpers | `projectActionsFor` ([projectActions.js](../../src/components/projects/projectActions.js)), `isProjectReadOnly`, `hasClosureSummary` in [utils/project.js](../../src/utils/project.js), [utils/closure.js](../../src/utils/closure.js) |
| Permission | `ARCHIVE_PROJECT` |
| Tests | `tests/closure.test.js`, `tests/project.test.js` |

**States.**

- A project is `ACTIVE`, `COMPLETED` or `ARCHIVED`. Completed and archived projects are read-only.
- The response's `readOnly` (also true in an archived workspace) drives the UI.
- **There is no project delete.**

**Actions.** `projectActionsFor` gives Complete, Reopen, Archive or Restore. Each opens `ProjectStatusDialog`:

- Complete asks what to do with open tasks and for the lessons learned.
- Archive asks for an optional reason.
- The project reloads afterwards.

**Won't do.** On completion the open tasks are either left open (`LEAVE_OPEN`) or closed as Won't do (`CLOSE_AS_WONT_DO`, `OPEN_TASKS` in [constants/projects.js](../../src/constants/projects.js)). A task closed this way has `closedAsWontDo` and is never shown as Done.

**Closure summary.** The `…/closure` page shows the frozen closure summary, plus the handover export:

- request it, then poll every 4 s while it is `QUEUED` or `RUNNING`;
- download it as a Blob through the client, from its relative endpoint, never from `downloadUrl`.

**Stale state.** A `409 "Project is read-only."`, or a lifecycle notification, fires `PROJECT_STATE_STALE_EVENT`, and the project reloads.

## 8. Known limitations

- **Performance not measured.** The health contract's "1,000 tasks in under 1 s" check has not been measured on the integrated page.
- **No project-level retrospective.** The closure summary includes lessons learned, but there is no separate retrospective for the whole project.
- **Lifecycle not checked in a browser.** No browser check of the lifecycle, or of the handover export on S3 storage, is recorded in this repository.
- **No component tests for the charts.**
