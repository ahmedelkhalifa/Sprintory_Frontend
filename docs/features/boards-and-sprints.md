# Boards, backlog, sprints and retrospectives

**Requirements:** R13 backlog, R14 sprint planning, R15 Scrum board and sprint lifecycle, R16 Kanban board, R31 retrospectives, R39 large boards (real-time). **Backend:** [board-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/board-docs.md), [sprints-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/sprints-docs.md), [retrospectives-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/retrospectives-docs.md), [realtime-work-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/realtime-work-docs.md).
**Related:** [task-management.md](task-management.md) · [reporting-and-analytics.md](reporting-and-analytics.md) (burndown, velocity, sprint report) · [assistant-and-ai.md](assistant-and-ai.md) (suggested priorities, sprint risk)

## 1. At a glance

| | |
| --- | --- |
| Routes | `…/board`, `…/backlog` (Scrum), `…/sprints` (Scrum), `…/sprints/:sprintId`, `…/sprints/retros/:retroId` |
| Components | [src/components/board/](../../src/components/board/), [src/components/backlog/](../../src/components/backlog/), [src/components/sprints/](../../src/components/sprints/), [src/components/retro/](../../src/components/retro/), shared pieces in [src/components/tasks/](../../src/components/tasks/) |
| Hooks | [useProjectWorkStream](../../src/hooks/useProjectWorkStream.js), [useTaskFilterMatches](../../src/hooks/useTaskFilterMatches.js), [useColumnConfig](../../src/components/board/useColumnConfig.jsx), [useClosePreview](../../src/components/board/useClosePreview.js), [useRetroBoard](../../src/components/retro/useRetroBoard.js), [useFillViewport](../../src/hooks/useFillViewport.js) |
| API | `getBoard` and the column calls in [projectsApi.js](../../src/api/projectsApi.js), [tasksApi.js](../../src/api/tasksApi.js), [sprintsApi.js](../../src/api/sprintsApi.js), [retrosApi.js](../../src/api/retrosApi.js) |
| Helpers | [utils/board.js](../../src/utils/board.js), [utils/task.js](../../src/utils/task.js) (`backlogView`, `moveInBacklog`, `movePermission`), [utils/sprint.js](../../src/utils/sprint.js) (`sprintRequest`, `validateSprint`, `completeSprintRequest`, `sprintFacts`), [utils/retro.js](../../src/utils/retro.js), [constants/retro.js](../../src/constants/retro.js), [tasks/dnd.js](../../src/components/tasks/dnd.js) |
| Libraries | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` for drag and drop |
| Tests | `tests/board.test.js`, `tests/task.test.js`, `tests/sprint.test.js`, `tests/retro.test.js` |
| Status | Implemented; the backend is in `main`, including retrospectives and the work stream. |

## 2. Board

[BoardTab](../../src/components/board/BoardTab.jsx) is used by both templates:

- **Scrum** shows the active sprint, with Complete sprint in the sprint header ([SprintBoardHeader](../../src/components/board/SprintBoardHeader.jsx)).
- **Kanban** shows all tasks, with soft WIP limits (`wipWarningText`: "4 / 3" in red when over).

The parts:

- **Columns** ([BoardColumn](../../src/components/board/BoardColumn.jsx)) sit open on the white page:
  - the status circle, the name, "4 · 15 pts", and a ⋯ menu on hover;
  - a tint and a blue outline only while a drag is over the column;
  - columns share the width (256–420px each), fill the screen, and their cards scroll inside;
  - "Add column" is a "+" after the last column.
- **Cards** ([BoardCard](../../src/components/board/BoardCard.jsx)) show:
  - the type and key with their marks (Won't do, carried over, blocked, risk) and the faces;
  - the title, grey when done;
  - one grey line with the priority, points, subtasks, the linked pull request and the milestone.
- **Quick add.** Kanban's quick add is the first column's top card ([QuickAddCard](../../src/components/board/QuickAddCard.jsx)).
- **Loading** shows [BoardSkeleton](../../src/components/board/BoardSkeleton.jsx).
- **Opening a task.** A click opens the task in a window ([TaskPanel](../../src/components/tasks/TaskPanel.jsx)), center or sidebar.
- **Columns are configured** with `CONFIGURE_BOARD` through [useColumnConfig](../../src/components/board/useColumnConfig.jsx). The same hook serves the column menus here and Settings → Board columns ([BoardColumnsSection](../../src/components/board/BoardColumnsSection.jsx)). The windows are [ColumnDialog](../../src/components/board/ColumnDialog.jsx), [ColumnFieldDialog](../../src/components/board/ColumnFieldDialog.jsx) and [DeleteColumnDialog](../../src/components/board/DeleteColumnDialog.jsx).
- **Moves are optimistic.** They use the backend's `afterTaskId` (null = first). On a `409` confirmation code they ask and resend; on another failure they roll back.

## 3. Backlog (Scrum)

[BacklogTab](../../src/components/backlog/BacklogTab.jsx) shows one table per planned or active sprint, plus the backlog. Each is a card ([TaskList](../../src/components/backlog/TaskList.jsx)) that folds down to its heading.

- **The heading** ([SprintHeader](../../src/components/backlog/SprintHeader.jsx)) shows:
  - the sprint's name and state;
  - the dates and one line of facts (`daysLeftText`, size, and in amber: not estimated, over capacity, past end date);
  - the people;
  - progress: "11 of 38 pts done" over a `StageBar`, or "18 of 24 pts planned" over a capacity bar;
  - Start sprint, and ⋯.
- **Rows** ([TaskRow](../../src/components/backlog/TaskRow.jsx)) are 44px high, on one shared grid ([rowLayout.js](../../src/components/backlog/rowLayout.js), container queries):
  - the columns are task, status, priority, label, milestone, points and person;
  - a click opens the task in the sidebar;
  - the drag handle and ⋯ show on hover.
- **Quick add** is a row of its own ([QuickAddRow](../../src/components/backlog/QuickAddRow.jsx)).
- **Data.** The sprint list has only planned and active sprints, with `taskIds` in sprint order. `loadWork` + `backlogView` turn them into task lists.
- **Suggested priorities** ([useSuggestedPriorities](../../src/components/backlog/useSuggestedPriorities.js), [PriorityHint](../../src/components/backlog/PriorityHint.jsx), [SuggestedOrder](../../src/components/backlog/SuggestedOrder.jsx)) add "Suggested: High · Why?" under a title, plus a "Sort by suggested order" view that never changes the saved order (see [assistant-and-ai.md §2](assistant-and-ai.md#2-insights-priorities-delays-and-bottlenecks)).

**Permissions:**

| Action | Permission |
| --- | --- |
| Rank the backlog | `MANAGE_BACKLOG` |
| Anything involving a sprint | `MANAGE_SPRINTS` |
| Task edits and every board move | `EDIT_TASKS` |

## 4. Sprints

### Planning, starting and completing

- **Create or edit** with [SprintDialog](../../src/components/backlog/SprintDialog.jsx). It shows the capacity suggestion and each member's availability ([SprintCapacity](../../src/components/backlog/SprintCapacity.jsx)).
  - Request bodies come from `sprintRequest`. PATCH is partial: dates are sent as a pair, and capacity is cleared with `clearCapacity`.
  - Dates are checked by `validateSprint`.
- **Start** with [StartSprintDialog](../../src/components/backlog/StartSprintDialog.jsx). Starting needs a goal and at least one task.
- **Complete sprint** (`MANAGE_SPRINTS`) uses [CompleteSprintDialog](../../src/components/board/CompleteSprintDialog.jsx):
  - it shows the close preview's done and unfinished points and items ([SprintEndPreview](../../src/components/board/SprintEndPreview.jsx)), asks for a goal answer and a note, and where unfinished work goes;
  - `completeSprintRequest` never sends both destinations;
  - an early close says "Complete early" when `endsEarly`; `EARLY_CLOSE_CONFIRMATION_REQUIRED` is the fallback.
- **Cancel sprint** (`CANCEL_SPRINTS`: Product Owner or Project Manager, never the Scrum Master) uses [CancelSprintDialog](../../src/components/board/CancelSprintDialog.jsx) and needs a reason.
- **After either:**
  - a `409 CONFLICT` closes the window and reloads the board;
  - a successful close opens the sprint's own page;
  - a manager is asked once whether to start a retro.

### The Sprints tab and an ended sprint's page

- **The Sprints tab** ([SprintsTab](../../src/components/sprints/SprintsTab.jsx)) is read-only. It has:
  - the running sprint's card ([CurrentSprintPanel](../../src/components/sprints/CurrentSprintPanel.jsx)): goal, `StageBar`, `DayStrip`, `sprintFacts`, and [ScopeChanges](../../src/components/sprints/ScopeChanges.jsx) (the last three changes, "Show all N");
  - every other sprint in one table ([SprintList](../../src/components/sprints/SprintList.jsx)): planned first, then ended sprints one page at a time;
  - the sprint risk banner and Summarize sprint (see [assistant-and-ai.md](assistant-and-ai.md)).
- **An ended sprint's page** `…/sprints/:sprintId` ([SprintSummaryPage](../../src/components/sprints/SprintSummaryPage.jsx), `sprintPath`) shows:
  - what the ended sprint saved and its done tasks (`listTasks` with `sprintId`);
  - unfinished tasks marked "Carried over ×N" (`carriedOverLabel`);
  - "Past end date" in the header, from the board's `activeSprint.overdue`.

## 5. Drag and drop

- `@dnd-kit` with shared ids, measuring (`DND_MEASURING`) and drop animation (`dropAnimationFor`) in [tasks/dnd.js](../../src/components/tasks/dnd.js).
- The drag copy lifts (`lifted`) and settles on drop.
- While the suggested order is on, nothing in the Backlog can be dragged.

## 6. Retrospectives

| | |
| --- | --- |
| Route | `…/sprints/retros/:retroId` ([RetroPage](../../src/components/retro/RetroPage.jsx), `retroPath`) |
| Entry | `retroEntry` in [utils/retro.js](../../src/utils/retro.js) decides Create / Open / nothing for a sprint (`RETRO_MANAGE`, the sprint's `retroId`). [RetroButton](../../src/components/retro/RetroButton.jsx) shows it on the sprint's page and the Sprints tab. |
| State | [useRetroBoard](../../src/components/retro/useRetroBoard.js) |
| Permissions | the board follows the response's `canContribute` / `canManage` / `canEdit` / `canDelete`, which also know when a retro is closed |

- **Layout.** The page looks like the Board:
  - the title with its state and a short recap of the sprint;
  - three open columns ([RetroColumn](../../src/components/retro/RetroColumn.jsx)), each ending with its question, such as "What went well?";
  - the actions as a fourth column ([RetroActions](../../src/components/retro/RetroActions.jsx)), including the earlier retro's unfinished actions.
- **Cards and actions.** A card ([RetroCard](../../src/components/retro/RetroCard.jsx)) shows its text, the tasks made from it, the author, the time and its votes. An action is a real task; the retro only links to it.
- **Changes go to the backend first**, and the answer is put into state. Votes are never counted here, and they are sent one at a time.
- **Refresh.** The board reloads every `RETRO_POLL_MS` (20 s), on Refresh, and after one of the `RETRO_REFRESH_CODES`.

## 7. Real-time updates

The Board and Backlog open `GET /projects/{id}/work-stream` ([useProjectWorkStream](../../src/hooks/useProjectWorkStream.js)):

- **`work-changed`** triggers a coalesced reload of the board or backlog and of the filter matches.
  - The reload waits while a drag, a move or a confirmation is in progress.
  - Filters and open windows are kept.
- **`access-revoked`** closes the stream and checks access again.
- **Every (re)connect reloads,** because the stream does not replay events.
- **No remote change is patched into local state.**

The Sprints tab, the sprint pages and retros are not on the stream (retros poll).

## 8. States

| State | What shows |
| --- | --- |
| Scrum with no active sprint | the Board says so, with a link to the Backlog |
| Empty column or backlog | the quick add, a short text |
| Read-only project | no drag, no quick add, no menus |
| Ended-sprint task | locked fields (see [task-management.md](task-management.md#2-tasks-and-the-task-page)) |
| Load error | `LoadState` with Try again |

## 9. Known limitations

- **Real-time is not covered by automated tests.** The backend document asks for a two-browser acceptance check and a proxy-buffering check on the real deployment. Neither is recorded in this repository.
- **A retro edit can be lost.** If someone deletes a retro card while its author is editing it, the card disappears with the next load, and the edit is lost.
- **Retros are not live.** They update by polling.
