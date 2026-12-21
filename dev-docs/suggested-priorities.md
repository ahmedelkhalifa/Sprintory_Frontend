# Suggested priorities (PMP-197)

Summary of the backend's `docs/ai-docs.md` §12, for the frontend. The request is `listPriorities` in
[insightsApi.js](../src/api/insightsApi.js), pure helpers are in [utils/priority.js](../src/utils/priority.js). The
backend is on its branch `features/suggested-priorities-spr-45`, **not in its main yet**.

## What it is

The backend scores every open top-level task from 0 to 100 (due date, tasks it blocks, milestone, current priority,
sprint, type, age) and suggests a higher priority when the score justifies one. It never suggests a lower one. No LLM is
involved, and nothing changes until someone changes it. The frontend never scores, picks or explains anything itself.

## Endpoint

`GET /projects/{projectId}/ai/priorities?filter=mismatches&page=0&size=20`, a `PageResponse`.

| `filter` | Answer |
| --- | --- |
| `mismatches` (default) | the tasks whose suggestion is higher than their priority, without the ones the caller dismissed |
| `all` | every scored task, the dismissed ones marked |

The fields the frontend uses:

| Field | Meaning |
| --- | --- |
| `position` | place in the full suggested order, from 1; the same with either filter, so `mismatches` can have gaps |
| `score`, `currentPriority`, `suggestedPriority`, `mismatch` | without a mismatch the two priorities are the same |
| `blocked`, `hint` | "Finish MOB-29 first."; `null` when not blocked |
| `explanation` | factors, sources and rule version, for the Why? panel |
| `suggestedActions` | only what the caller may do: `SET_PRIORITY`, `REPRIORITIZE_TASK` |
| `insightKey`, `dismissed` | the key to dismiss or restore; `null` without a mismatch |

Access is the same as for the [insights](assistant.md): project members with `VIEW_WORK`, Viewers too; `404` for anyone
else. A completed or archived project answers an empty page (the screens don't ask).

## Screens

- **Assistant page, Priorities** ([PrioritySection](../src/components/assistant/PrioritySection.jsx),
  [usePriorities](../src/components/assistant/usePriorities.js)): the suggestions, or every scored task with "Show all
  tasks". Each row has the priority and the suggested one, the score, the task, what to finish first, Why?, the actions
  and Dismiss / Undo. The actions are links, except `SET_PRIORITY`, `RAISE_TASK_PRIORITY` and `REPRIORITIZE_TASK` to the top, which also have Apply (PMP-200, PMP-201, [proposals.md](proposals.md)); the link opens the task,
  `REPRIORITIZE_TASK` the Backlog. An action this version doesn't know isn't shown there.
- **Dismissing** uses the insight endpoints with `insightKey`, through
  [useInsightLists](../src/components/assistant/useInsightLists.js). "Show dismissed" lists dismissed suggestions with
  the other insights.
- **Backlog hints** ([PriorityHint](../src/components/backlog/PriorityHint.jsx)): "Suggested: High · Why?" under the
  title, in the sprints too. A failed load shows no hints and no error: the Backlog works without them. A hint is left
  out when the task's priority has changed since the suggestions were loaded.
- **Sort by suggested order** ([SuggestedOrder](../src/components/backlog/SuggestedOrder.jsx),
  [useSuggestedPriorities](../src/components/backlog/useSuggestedPriorities.js)): loads `filter=all` page by page (100
  each) and sorts the backlog by `position`, on screen only. It never calls the rank endpoint: while it's on nothing can
  be dragged, and the row menu has no "Move to top / bottom of backlog". Tasks that aren't scored (done ones) come last.
- **Overview card**: nothing new; the suggestions arrive with the other insights.
