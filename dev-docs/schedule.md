# Timeline / schedule (PMP-48, backend PMP-153)

Summary of the backend's `docs/schedule-docs.md` (with milestones, PMP-46; as of 27 Nov 2026), for the frontend. API in
[scheduleApi.js](../src/api/scheduleApi.js), pure helpers in [utils/schedule.js](../src/utils/schedule.js), screens in
[src/components/timeline/](../src/components/timeline/).

## Task dates

- `startDate` / `dueDate` (`YYYY-MM-DD`) on create and on the task PATCH, **both or neither**, due on or after start (the
  same day is fine). Remove both with `clearDates: true`; omitted means unchanged. One date alone or a reversed pair:
  `400 BAD_REQUEST` ("Set both dates or none."). They come back on every `TaskResponse`.
- `EDIT_TASKS`; a Viewer gets `403`. Archived workspace `409 WORKSPACE_ARCHIVED`; a completed or archived project `409
  CONFLICT` ("Task dates are read-only in this project state.") for date changes only.
- History: `FIELD_CHANGED` with `field` `START_DATE` / `DUE_DATE` (ISO dates or null), and `MILESTONE` (names).
- Frontend: `validateTask` checks the pair, `taskChanges` sends both together or `clearDates`
  ([utils/task.js](../src/utils/task.js)); the task page's [TaskDateFields](../src/components/tasks/TaskDateFields.jsx)
  saves the pair when the focus leaves it; [CreateTaskDialog](../src/components/tasks/CreateTaskDialog.jsx) takes them too.

## `GET /projects/{projectId}/schedule`

Members only (`VIEW_WORK`); anyone else, a workspace admin outside the project too, gets `404`. Read-only states can read.
Optional filters (AND): `assigneeId`, `statusId`, `statusCategory`, `milestoneId`, `sprintId`, `type`, `hideDone=true`,
`from` / `to`. They narrow the scheduled rows only; `unscheduled` and `milestones` stay project-wide.

```jsonc
{
  "today": "2026-11-26", "earliestStartDate": "2026-11-08", "latestDueDate": "2026-11-12", // project-wide bounds
  "canEditDates": true, "milestonesAvailable": true,
  "tasks": [{ "id": 10, "key": "PMP-10", "title": "Backend", "startDate": "2026-11-08", "dueDate": "2026-11-10",
              "statusCategory": "IN_PROGRESS", "statusId": 2, "statusName": "In Progress", "type": "TASK",
              "assigneeId": 7, "assignee": "Ada Lovelace", "sprintId": 4, "milestoneId": null }],   // start date, then id
  "dependencies": [{ "id": 21, "blockerId": 10, "blockedId": 11 }],                          // both ends shown
  "milestones": [{ "id": 4, "name": "Beta release", "targetDate": "2026-11-20" }],
  "conflicts": [{ "type": "DEPENDENCY", "taskIds": [10, 11], "dependencyId": 21, "milestoneId": null,
                  "message": "PMP-11 starts before PMP-10 ends" }],
  "unscheduled": [{ "id": 12, "key": "PMP-12", "title": "Testing", "hint": "blocked by PMP-11, set dates to see it on the chart" /* … */ }]
}
```

- A bar runs from its start day to the **end** of its due day (inclusive). An arrow goes from the end of the blocker's
  bar to the start of the blocked one's.
- Conflicts are computed by the backend: a blocked task starting on or before its open blocker's due day
  (`DEPENDENCY`, ids `[blocker, blocked]`), an open task ending after its milestone's target day (`MILESTONE`). A DONE
  blocker never conflicts. Saving is never refused, but it asks first (§5, below).
- **Confirmation (schedule-docs §5).** A task `PATCH` whose new `startDate` / `dueDate` make a conflict the task
  didn't have answers `409 SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED` and saves nothing. Its `conflicts` are the
  Timeline's fields (`type`, `taskIds`, `dependencyId`, `milestoneId`, `message`) plus `blocker { id, key, title,
  dueDate }` / `blocked { id, key, title, startDate }` (DEPENDENCY) or `milestone { id, name, targetDate }`
  (MILESTONE). The same body again with `confirmScheduleConflict: true` saves; a column change in it can then ask for
  `confirmBlocked` / `confirmOpenSubtasks` too, keeping the flags already confirmed. It never asks when clearing
  dates, resending the same dates, creating a task, editing a subtask, or for a conflict the task already had.
  Frontend: [TaskView](../src/components/tasks/TaskView.jsx) (task page and both task windows; the only place dates
  are saved) asks with [ScheduleConflictDialog](../src/components/tasks/ScheduleConflictDialog.jsx) through
  `MoveConfirmDialog` ("Save dates with a conflict?", one sentence per conflict from `conflictLines`, Cancel / Save
  anyway), and the picked dates stay in the boxes until then (`pending` on TaskDateFields); `saveConfirmation` /
  `confirmedSave` in [utils/dependency.js](../src/utils/dependency.js).
- `canEditDates` is false for Viewers and read-only states. The chart is view-only for everyone.

## How the frontend does it

- **Tab:** Timeline (`timeline`, members only, Scrum and Kanban): [TimelineTab](../src/components/timeline/TimelineTab.jsx)
  loads the schedule (filters as params) and the members / columns / sprints for the filters.
- **Chart:** [TimelineChart](../src/components/timeline/TimelineChart.jsx), laid out once per answer and zoom by
  `timelineLayout`: it always fills the rest of the screen (a short list too) and scrolls inside, with a sticky task list
  ([TimelineRowList](../src/components/timeline/TimelineRowList.jsx)) and date header, Day / Week / Month zoom (36 / 14 /
  4 px a day, remembered), a Today line and button, one SVG for the arrows (red for a conflict), milestone diamonds with
  their names and a dashed line ([TimelineMilestones](../src/components/timeline/TimelineMilestones.jsx)), a red outline
  on conflict bars and a warning icon on their row in the list, one shared hover card. Each bar
  ([TimelineBars](../src/components/timeline/TimelineBars.jsx)) only sets its position inline, so 500 rows stay light.
- **Where it opens:** on today, scrolled down to the first unfinished task whose bar is in that view (`firstRowInView`);
  the Today button goes back there. A row whose bar is out of view shows its dates at that edge ("← Nov 9 – 11",
  `offscreenSide`, [OffscreenDates](../src/components/timeline/OffscreenDates.jsx)), and a click scrolls to the bar.
- **Clicking a bar** opens the task page **in a new browser tab**, and **clicking a diamond** its milestone page
  (`milestonePath`, §4); coming back (the tab shows again, or the window gets the focus) reloads the schedule, so fixed
  dates and conflicts show at once. There is a Refresh button too.
- **Lists behind toolbar buttons** ([ToolbarList](../src/components/general/ToolbarList.jsx)), there only when they have
  something: "6 conflicts" ([ConflictsList](../src/components/timeline/ConflictsList.jsx): pick one to scroll to it, the
  blocked row, else the blocker) and "4 unscheduled" ([UnscheduledList](../src/components/timeline/UnscheduledList.jsx):
  the hint, Set dates / Open).
- **Filters:** [TimelineFilters](../src/components/timeline/TimelineFilters.jsx) reuses the Board's Filter window:
  Assignee, Milestone, Type, Status, plus Hide done.
- **Sprint (Scrum):** [SprintSelect](../src/components/timeline/SprintSelect.jsx), first on the toolbar, not a filter: the
  running sprint by default, every sprint when none runs. Another pick goes into the url (`?sprint=<id>` or `all`,
  `timelineSprint`); the schedule waits for the sprint list, so the first answer is already the right sprint's. The
  unscheduled list is narrowed to it here (the backend always sends the whole project's), and the Progress report's and
  the health card's conflict links open `?sprint=all` (or the report's sprint). It lists the active and planned sprints (`GET /projects/{id}/sprints`) and the ended ones, newest first (every page of
  `GET /projects/{id}/sprints/history`, `listAllEndedSprints`), since work finished in a sprint keeps it
  (`sprintFilterSprints`).
- **The filters' choices** (members, columns, sprints) load apart from the schedule; if they fail, an alert with Try
  again sits above the chart, which still shows.

## Not done yet

- Nothing known. In a completed or archived project (PMP-63) the whole task is read-only, dates included: the task page
  follows `readOnly`, so the date fields are disabled.
