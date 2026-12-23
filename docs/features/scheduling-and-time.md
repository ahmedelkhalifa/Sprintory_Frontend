# Scheduling and time

The Timeline (Gantt), task dates, milestones, time logging, time reporting, allocations and workload.

**Requirements:** R12 milestones, R18 timeline, R19 time tracking, R20 allocations, R21 workload. **Backend:** [schedule-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/schedule-docs.md), [milestones-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/milestones-docs.md), [time-logging-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/time-logging-docs.md), [time-reporting-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/time-reporting-docs.md), [allocations-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/allocations-docs.md), [workload-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/workload-docs.md).
**Related:** [task-management.md](task-management.md) · [reporting-and-analytics.md](reporting-and-analytics.md) (Time report, Workload history)

## 1. Timeline (Gantt) and task dates

| | |
| --- | --- |
| Route | `…/timeline`, `?sprint=<id>` or `?sprint=all` |
| Components | [src/components/timeline/](../../src/components/timeline/): `TimelineTab`, `TimelineChart`, `SprintSelect`, `ConflictsList`, `UnscheduledList`, `OffscreenDates`; [ToolbarList](../../src/components/general/ToolbarList.jsx); [ScheduleConflictDialog](../../src/components/tasks/ScheduleConflictDialog.jsx); [TaskDateFields](../../src/components/tasks/TaskDateFields.jsx) |
| API | [scheduleApi.js](../../src/api/scheduleApi.js) (`GET /projects/{id}/schedule`) |
| Helpers | [utils/schedule.js](../../src/utils/schedule.js) (`timelineRange`, `barBox`, `axisTicks`, `arrowPath`, `timelineLayout`, `conflictTarget`, `timelineSprint`, `openingLeft`, `firstRowInView`) |
| Visibility | members only (Scrum and Kanban); the schedule answers 404 to anyone else |
| Tests | `tests/schedule.test.js` |

### Task dates

- **Pairs only.** Tasks have an optional `startDate` / `dueDate`, always set as a pair. `validateTask` checks this, and `taskChanges` sends both dates or `clearDates`.
- **Schedule conflicts.** New dates that create a conflict answer `409 SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED`. `TaskView` asks with `ScheduleConflictDialog` and resends with `confirmScheduleConflict`.

### The chart

**What it draws:**

- bars, dependency arrows and milestone diamonds with their names;
- a Today line, and Day / Week / Month zoom;
- conflicts in red (the backend computes them);
- the Board's filter window, with extra Timeline groups.

**How it opens:**

- It fills the rest of the screen (`useFillViewport`).
- It opens on the work of now: today in the middle, scrolled to the first unfinished task.

**Lists and off-screen rows:**

- Conflicts and undated tasks are lists behind toolbar buttons ("6 conflicts", "4 unscheduled").
- A row whose bar is out of view shows its dates at the edge ("← Nov 9 – 11"); a click scrolls to the bar.

**Clicks:**

- A bar opens its task, and a diamond opens its milestone page, both in a new tab.
- The chart reloads when you come back to it.

**Scrum sprints:**

- The chart shows the running sprint by default, or every sprint when none is running.
- [SprintSelect](../../src/components/timeline/SprintSelect.jsx) keeps another choice in the URL.
- Each sprint opens on its own dates.

**Performance:** bars set only their position inline, so 500 rows stay light.

## 2. Milestones

| | |
| --- | --- |
| Where | the Overview's Milestones section ([ProjectMilestonesSection](../../src/components/milestones/ProjectMilestonesSection.jsx), anchor `#milestones`) and the page `…/milestones/:milestoneId` ([MilestonePage](../../src/components/milestones/MilestonePage.jsx), `milestonePath`) |
| Components | [src/components/milestones/](../../src/components/milestones/): `MilestoneDialog`, `LinkTasksDialog`, `TaskMilestoneField`, `MilestoneChip`, `MilestoneRow` |
| API | [milestonesApi.js](../../src/api/milestonesApi.js) |
| Helpers | [utils/milestone.js](../../src/utils/milestone.js) (`progressLabel`, `validateMilestoneForm`, `milestoneRequest`) |
| Permissions | `MILESTONE_MANAGE` to create, edit, delete and restore; `MILESTONE_LINK` to link or unlink top-level tasks (`PUT /tasks/{id}/milestone`) |
| Visibility | members only, in Scrum and Kanban |
| Tests | `tests/milestone.test.js` |

- **Subtasks** inherit their parent's milestone and cannot change it.
- **Where milestones show.** [MilestoneChip](../../src/components/milestones/MilestoneChip.jsx) shows the milestone on Backlog rows and Board cards. The filter bar filters by `milestoneId` or by "no milestone".
- **Delete and Undo.** Delete offers Undo (`POST /milestones/{id}/restore`); the former tasks stay unlinked.
- **Refusals.** After a `409` or `WORKSPACE_ARCHIVED`, the list reloads.

## 3. Time logging

| | |
| --- | --- |
| Where | the task and subtask pages' Time tracking panel ([TaskTimeSection](../../src/components/timelog/TaskTimeSection.jsx)), the task windows, the Backlog row menu |
| Components | [src/components/timelog/](../../src/components/timelog/): `LogTimeDialog`, `TaskTimeSection`, `TaskAllEntries` |
| API | [timeEntriesApi.js](../../src/api/timeEntriesApi.js) (fires `TIME_LOGGED`) |
| Hooks | [useTimeLogged](../../src/hooks/useTimeLogged.js) |
| Helpers | [utils/timeLog.js](../../src/utils/timeLog.js) (`parseDuration`, `localIsoDate`, `timeEntryRequest`), `validateTimeEntry` in [utils/validation.js](../../src/utils/validation.js), `formatMinutes` in [utils/format.js](../../src/utils/format.js), [constants/timeLog.js](../../src/constants/timeLog.js) |
| Permissions | buttons follow the summary's `canLog`; the backlog menu uses `LOG_TIME` and `writable` |
| Tests | `tests/timeLog.test.js` |

- **What an entry is:** whole minutes on a day, with an optional plain note. Each person sees only their own entries; everyone sees the totals.
- **One window everywhere:** [LogTimeDialog](../../src/components/timelog/LogTimeDialog.jsx).
  - **Duration.** It accepts `1h 30m`, `90m`, `2h` and `1.5h`. A bare number or a fraction of a minute is refused, never rounded.
  - **Day.** It defaults to, and stops at, the user's own day (`localIsoDate()`, never `toISOString`).
  - **Backend refusals** show in the window, and the input is kept: `INVALID_TIME_ENTRY`, `409 TIME_DAILY_LIMIT_EXCEEDED` (24 hours a day), a read-only project.
- **Totals are never counted in the frontend.** Every write fires `TIME_LOGGED`, and open panels for that task or its parent reload.
- **Notes are plain React text**, never HTML.

## 4. Time reporting

| | |
| --- | --- |
| Where | a task's **All entries** switch ([TaskAllEntries](../../src/components/timelog/TaskAllEntries.jsx), `TIME_VIEW_ALL`) and Reports → Time ([TimeView](../../src/components/reports/TimeView.jsx), Scrum and Kanban) |
| API | `getTaskTimeReport` / `getProjectTimeReport` in [timeEntriesApi.js](../../src/api/timeEntriesApi.js) |
| Helpers | [utils/timeReport.js](../../src/utils/timeReport.js) |
| Permissions | `TIME_VIEW_ALL` (Project Manager, Product Owner, Scrum Master) sees everyone; others see "My time" |
| Tests | `tests/timeReport.test.js` |

- **Who sees what.** Managers get a total per person, then one person's entries. Everyone else sees only their own time.
- **Grouping and filters.** Group by task or by day. The default period is the last 14 days, sent as explicit local dates. There is a task search (`q`), a sprint filter (Scrum only) and a milestone filter. A page holds 50 entries.
- **Totals come from the backend** (`totalMinutes`, `byUser`, `byTask`, `byDay`) and cover every page. **Never sum a page.**
- **The manager overview** is a separate request **without** `userId`, so the person selector keeps everyone.
- **Edit and delete.** Only the caller's own entries can be edited or deleted ([useOwnEntryActions](../../src/components/timelog/useOwnEntryActions.jsx)), a manager included.

## 5. Allocations

| | |
| --- | --- |
| Where | the Overview's Team capacity card ([TeamCapacityCard](../../src/components/allocations/TeamCapacityCard.jsx)), the page `…/allocations` ([AllocationsPage](../../src/components/allocations/AllocationsPage.jsx), `allocationsPath`, `?user=`), a top-level task's Allocations section ([TaskAllocations](../../src/components/allocations/TaskAllocations.jsx)) |
| Components | [src/components/allocations/](../../src/components/allocations/): `AllocationDialog`, `useAllocationActions` |
| API | [allocationsApi.js](../../src/api/allocationsApi.js) |
| Helpers | [utils/allocation.js](../../src/utils/allocation.js) (`canSeeAllocations`) |
| Permissions | `ALLOCATION_MANAGE` (Project Manager and every workspace admin), `ALLOCATION_VIEW_ALL` (PM, PO, SM), `ALLOCATION_VIEW_OWN` (everyone except Viewers, who see nothing and can't be allocated); the UI follows the responses' `scope` / `canManage` |
| Tests | `tests/allocation.test.js` |

- **What an allocation is:** a planned share (1–100% of full time) of a person, for a project or for a top-level task in it, over a period.
- **The total while you type.** [AllocationDialog](../../src/components/allocations/AllocationDialog.jsx) asks `GET …/allocations/load` 300 ms after the last change and drops older answers. It shows:
  - the peak total, e.g. "This project 60% + other projects 50% = 110%" (other projects are never named);
  - the task-share warnings.
  - Neither blocks Save.
- **Overlaps.** `409 ALLOCATION_OVERLAP` keeps the window open with the message.

## 6. Workload

| | |
| --- | --- |
| Where | the page `…/workload` ([WorkloadPage](../../src/components/workload/WorkloadPage.jsx), `workloadPath`), the Team capacity card's workload part |
| Components | [src/components/workload/](../../src/components/workload/): `WorkloadTable`, `WorkloadWarnings`, `useWorkload`, `loadTint` |
| API | [allocationsApi.js](../../src/api/allocationsApi.js) |
| Helpers | [utils/workload.js](../../src/utils/workload.js) (`canSeeWorkload`, `workloadRuns`) |
| Visibility | only members whose role holds `ALLOCATION_VIEW_OWN`: no Viewers, and no workspace admin outside the project. `scope` is ALL (PM, PO, SM) or OWN ("My workload"). |
| Tests | `tests/workload.test.js` |

- **What it shows:** each person's total share per week or day, this project plus their other active projects (never named). Over 100% is overallocated.
- **The backend computes everything:** each total, `level`, the busiest day and the warnings.
- **Controls.** Weekly / Daily (only this choice is remembered), and Earlier / Today / Later.
- **Bars.** Weeks or days in a row with the same numbers become one bar. Blue deepens as the person fills up, amber from 81%, red over 100%.
- **Warnings** sit behind a "2 over 100%" button.
- **Rebalancing.** With `canManage`, a warning's Rebalance, the names and an empty row's Allocate open the Allocations page for that person, which then offers "Back to Workload".

## 7. Known limitations

- **Performance targets not measured.** The backend contracts set timing targets: 5,000 time entries in under 2 s; 30 members over 8 weeks in under 2 s; 62 days in under 3 s. They have not been measured on the integrated pages.
- **No timer.** There is no start/stop timer for time logging; time is entered by hand.
- **Workload counts allocations only.** It does not use task estimates or logged time.
