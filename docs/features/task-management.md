# Task management

Tasks and subtasks, the task page and its windows, assignees, the filter bar, comments, mentions, history, dependencies, delete and Undo, and watching.

**Requirements:** R09 tasks, R10 subtasks, comments and history, R11 dependencies, R26 @mentions. **Backend:** [tasks-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/tasks-docs.md), [multiple-assignees-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/multiple-assignees-docs.md), [comments-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/comments-docs.md), [mentions-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/mentions-docs.md), [task-history-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/task-history-docs.md), [dependencies-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/dependencies-docs.md).
**Related:** [boards-and-sprints.md](boards-and-sprints.md) · [scheduling-and-time.md](scheduling-and-time.md) (dates, time, allocations) · [files-and-images.md](files-and-images.md) (attachments) · [ui-and-design-system.md §7](../ui-and-design-system.md#7-rich-text) (editor)

## 1. At a glance

| | |
| --- | --- |
| Routes | `…/projects/:projectId/tasks/:taskId` (task or subtask page); windows open from the Board and Backlog |
| Pages | [TaskPage](../../src/pages/tasks/TaskPage.jsx) (outside `ProjectPage`, so it checks `VIEW_WORK` itself and shows `NoWorkAccess`) |
| Main components | [TaskView](../../src/components/tasks/TaskView.jsx), [SubtaskView](../../src/components/tasks/subtasks/SubtaskView.jsx), [TaskPanel](../../src/components/tasks/TaskPanel.jsx), [CreateTaskDialog](../../src/components/tasks/CreateTaskDialog.jsx), [details/](../../src/components/tasks/details/) (`DetailsCard`, `AssigneeField`, `LabelField`), [TaskDescription](../../src/components/tasks/TaskDescription.jsx), [TaskDateFields](../../src/components/tasks/TaskDateFields.jsx), [subtasks/](../../src/components/tasks/subtasks/), [TaskActivity](../../src/components/tasks/TaskActivity.jsx), [TaskComments](../../src/components/tasks/TaskComments.jsx), [TaskHistory](../../src/components/tasks/TaskHistory.jsx), [dependencies/](../../src/components/tasks/dependencies/), [filters/](../../src/components/tasks/filters/), [TaskDeleteAction](../../src/components/tasks/TaskDeleteAction.jsx), [TaskWatchToggle](../../src/components/tasks/TaskWatchToggle.jsx) |
| Shared pieces | [AssigneePicker](../../src/components/tasks/AssigneePicker.jsx), [TaskValueSelect](../../src/components/tasks/TaskValueSelect.jsx), [TaskTypePicker](../../src/components/tasks/TaskTypePicker.jsx), [StatusIcon](../../src/components/tasks/StatusIcon.jsx), [WontDoMark](../../src/components/tasks/WontDoMark.jsx), [EndedSprintMark](../../src/components/tasks/EndedSprintMark.jsx), [OpenSubtasksDialog](../../src/components/tasks/OpenSubtasksDialog.jsx), [MoveConfirmDialog](../../src/components/tasks/MoveConfirmDialog.jsx), [useQuickAddTask](../../src/components/tasks/useQuickAddTask.js), [loadWork](../../src/components/tasks/loadWork.js) |
| Hooks and contexts | [useFieldSave](../../src/hooks/useFieldSave.js), [useTaskFilterMatches](../../src/hooks/useTaskFilterMatches.js), [useTasksChanged](../../src/hooks/useTasksChanged.js), [UndoDeleteProvider](../../src/context/UndoDeleteProvider.jsx) |
| API | [tasksApi.js](../../src/api/tasksApi.js), [commentsApi.js](../../src/api/commentsApi.js), [mentionsApi.js](../../src/api/mentionsApi.js), [dependenciesApi.js](../../src/api/dependenciesApi.js) |
| Helpers | [utils/task.js](../../src/utils/task.js) (`taskChanges`, `subtaskChanges`, `describeTasks`, `historyLine`, `statusFill`, `scheduleSummary`, `taskAssigneeIds`, `movePermission`, …), [utils/taskFilters.js](../../src/utils/taskFilters.js), [utils/comment.js](../../src/utils/comment.js), [utils/dependency.js](../../src/utils/dependency.js), [utils/richText.js](../../src/utils/richText.js), [utils/validation.js](../../src/utils/validation.js) (`validateTask`), [constants/tasks.js](../../src/constants/tasks.js) |
| Tests | `tests/task.test.js`, `tests/taskFilters.test.js`, `tests/dependency.test.js`, `tests/richText.test.js` |
| Status | Implemented; the backend is in `main`. |

## 2. Tasks and the task page

- **What a task has:** a type, a title, a rich-text description, a status, a priority, labels, story points, assignees, optional start and due dates, a milestone and a sprint.
- **A task's status is a board column** (`statusId`). "Done" means a column of category `DONE` (`columnCategory`, `doneColumnIds`).
- **A status is drawn as a circle that fills as the work moves right** ([StatusIcon](../../src/components/tasks/StatusIcon.jsx), `statusFill`): empty for to do, half or more for in progress, full for done.
- **Each field saves on its own** (Jira-style) through [useFieldSave](../../src/hooks/useFieldSave.js). It runs `validateTask` + `taskChanges` and allows one save at a time. The description has its own Save / Cancel.
- **The Details card** ([details/DetailsCard.jsx](../../src/components/tasks/details/DetailsCard.jsx)):
  - People (`AssigneeField`; "Assign to me" while nobody is assigned);
  - Priority, Type and Milestone as quiet fields;
  - labels as chips: up to `TASK_LABELS_MAX` (20) of `TASK_LABEL_MAX` (50) characters, and a label that differs only in case isn't added twice;
  - story points;
  - Schedule ([TaskDateFields](../../src/components/tasks/TaskDateFields.jsx): two date boxes saved as a pair, with `scheduleSummary` "7 days · due in 9 days" under them).
  - Time tracking is a card under it (see [scheduling-and-time.md](scheduling-and-time.md#3-time-logging)).
- **Long text and times.** A long description folds after 8 lines ([ClampedContent](../../src/components/general/ClampedContent.jsx)). Created and Updated show as "2 months ago" (`fromNow`), with the exact time on hover.
- **Three layouts for one view.** `TaskView` is used:
  - as the full page;
  - as `layout="sidebar"` (a drawer: every field saves at once, no attachments or activity; the Backlog's only view);
  - as `layout="center"` (the Board's default: a two-column dialog whose footer has OK and Delete).
  - The Board's Sidebar / Center switch is remembered by [useTaskPanelView](../../src/hooks/useTaskPanelView.js). "Open full page" opens a new browser tab.
- **Creating.** Use [CreateTaskDialog](../../src/components/tasks/CreateTaskDialog.jsx), opened by the project header's Create task on any tab; it also accepts `initialValues` from an assistant proposal. The Backlog and Kanban board also have quick add (`useQuickAddTask`).
- **Ended sprints.** A done task of an ended sprint, and its subtasks, are read-only (`409 "Tasks of an ended sprint can't be changed."`). The page locks their fields with [EndedSprintMark](../../src/components/tasks/EndedSprintMark.jsx); comments, files and time stay open.
- **Won't do.** A task closed as Won't do (`closedAsWontDo`) shows [WontDoMark](../../src/components/tasks/WontDoMark.jsx), never as Done.

### Multiple assignees

- **Use the array.** A task or subtask has `assigneeIds`, a sorted array of zero or more equal assignees, and there is no primary assignee. The old `assigneeId` is deprecated; use `taskAssigneeIds(task)` to read assignees.
- **Who can be picked.** [AssigneePicker](../../src/components/tasks/AssigneePicker.jsx) picks several project members, and a change saves `{ assigneeIds: [...] }`.
- **Filtering.** The filter bar can include subtask assignees (`includeSubtaskAssignees`).

### Subtasks

- **One level only.** A subtask's time estimate is in minutes ([src/components/tasks/subtasks/](../../src/components/tasks/subtasks/)).
- **Its own page.** A subtask opens on the same route as `SubtaskView` and saves through the subtask endpoint (`subtaskChanges`).
- **Moving the parent.** Moving a parent with open subtasks into Done answers `409 OPEN_SUBTASKS_CONFIRMATION_REQUIRED`. The page, the windows and board drags ask with `OpenSubtasksDialog` and resend with `confirmOpenSubtasks: true`.

### Delete and Undo

- Deleting goes through [TaskDeleteAction](../../src/components/tasks/TaskDeleteAction.jsx), which then offers Undo through the snackbar of [UndoDeleteProvider](../../src/context/UndoDeleteProvider.jsx).
- `restoreTask` fires `TASKS_CHANGED`, and lists listen with `useTasksChanged`.

## 3. Board and Backlog filter bar

- **The bar.** [TaskFilterBar](../../src/components/tasks/filters/TaskFilterBar.jsx), with [FilterPanel](../../src/components/tasks/filters/FilterPanel.jsx) and [ActiveFilterChips](../../src/components/tasks/filters/ActiveFilterChips.jsx).
- **The filters:** text, type, priority, status, assignees, labels, milestone (or none), Blocked tasks only and overdue only; on the Timeline, also sprint groups.
- **The backend does the filtering.** [useTaskFilterMatches](../../src/hooks/useTaskFilterMatches.js) asks `GET …/tasks` with the filter parameters. The text search waits 300 ms; the other filters apply at once.
- **What the result is.** It returns a set of matching ids. The Board and Backlog still load every task, because counts, sprint progress and drag maths use all of them.
- **State.** `ProjectPage` holds the filters (`taskFilters`), so the Board and Backlog share them while the project stays open. They are not kept in the URL. Links can set a starting filter with `?overdueOnly=true`, `?blockedOnly=true`, `?sprintId=` or `?milestoneId=`; `useUrlTaskFilters` in [ProjectTabPages.jsx](../../src/pages/projects/ProjectTabPages.jsx) applies it once and removes it from the URL.

## 4. Rich text and mentions

- **Format.** Descriptions and comments are TipTap documents sent as a JSON **string**. Chat messages are sent as an object. Old plain-text descriptions open through `toDoc`.
- **Mentions.** `@` suggestions come from `GET …/mentionables` (the project's people and teams).
- **Showing them.** Comments and chat messages carry a `mentions` list with the current names.
- **Errors.** `INVALID_RICH_TEXT` and `INVALID_MENTION` (`isRichTextError`) show next to the editor, and the draft is kept.

## 5. Comments, mentions and history

The task page's Activity ([TaskActivity](../../src/components/tasks/TaskActivity.jsx)), also on a subtask's page:

- **Comments** ([TaskComments](../../src/components/tasks/TaskComments.jsx)):
  - oldest first, with Load more;
  - edit and delete follow the backend's `canEdit` / `canDelete`;
  - writing needs `COMMENT`.
- **History** ([TaskHistory](../../src/components/tasks/TaskHistory.jsx)):
  - a paged feed; `historyLine` turns an entry into words;
  - a `CARRIED_OVER` line links to the ended sprint's page;
  - a change made by GitHub shows a GitHub icon (`isGitHubActor`);
  - a change applied from an assistant proposal says "via Rin" (`source: "ASSISTANT"`, `VIA_ASSISTANT_TEXT`).

## 6. Dependencies

- **The link.** One directed link, "A blocks B", between live top-level tasks of one project.
- **"Blocked" is computed by the backend.** A task is blocked when an open blocker sits in a non-DONE column. Every task response carries `blocked` / `openBlockers`; the frontend never works it out.
- **The task's Dependencies section** ([TaskDependencies](../../src/components/tasks/dependencies/TaskDependencies.jsx), not on subtasks) lists Blocked by and Blocks, with Add / Remove by the response's `canManage`.
  - [AddDependencyDialog](../../src/components/tasks/dependencies/AddDependencyDialog.jsx) searches the project's tasks and shows a cycle's whole path when the backend refuses one.
- **Marks and filter.** Board cards and backlog rows show [BlockedMark](../../src/components/tasks/dependencies/BlockedMark.jsx), with the open blockers in its tooltip. The filter bar has "Blocked tasks only" (`blockedOnly`).
- **Moving a blocked task.** A forward move answers `409 BLOCKED_TASK_CONFIRMATION_REQUIRED`. The board, the task page and the windows ask with [MoveConfirmDialog](../../src/components/tasks/MoveConfirmDialog.jsx) and resend with the flag, through `saveConfirmation` / `confirmedSave`, which also chain the open-subtasks confirmation.

## 7. Watching

[TaskWatchToggle](../../src/components/tasks/TaskWatchToggle.jsx) on the task page and in the task windows subscribes the user to the task's notifications.

## 8. Permissions

| Action | Permission |
| --- | --- |
| see tasks | `VIEW_WORK` (Viewers included) |
| create, edit, move, delete | `EDIT_TASKS` |
| comment | `COMMENT`; moderators delete others' comments (`MODERATE_COMMENTS`, shown through `canDelete`) |
| dependencies | `canManage` on the dependency response (`DEPENDENCY_MANAGE`) |
| any change in a read-only project or archived workspace | refused; controls hidden |

## 9. States

- **Loading.** The page shows a skeleton, and the windows show the card's data until the full task arrives.
- **404.** The task was deleted or is not visible. The page shows not found.
- **Save failures** show under the field, which keeps the typed value.
- **Real-time.** The task page itself is not live. The Board and Backlog reload on `work-changed` (see [boards-and-sprints.md](boards-and-sprints.md#7-real-time-updates)).

## 10. Known limitations

- **Stale mention names in descriptions.** A description's mentions show the label stored in the text, which can be out of date after a rename. The task response has no `mentions` list; comments and chat messages do.
- **Restoring is Undo only.** A deleted task can be restored only right after the delete, from the Undo snackbar. The backend has no list of deleted tasks.
- **No Watch toggle on a subtask's page.**
- **No component tests.** The views and dialogs have no automated tests.
