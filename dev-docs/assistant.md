# Assistant: insights, "Why?" and risks (PMP-194, PMP-198)

Summary of the backend's `docs/ai-docs.md` (story PMP-192, backend PMP-193), for the frontend. API in
[insightsApi.js](../src/api/insightsApi.js), pure helpers in [utils/insight.js](../src/utils/insight.js), screens in
[src/components/assistant/](../src/components/assistant/). The backend is in its main, **but no production rule is
registered in PMP-192**; since then the priority rules (PMP-197, backend `ai-docs.md` §12) and the delay-risk and bottleneck
rules (PMP-198, §13) are. The screens need no new request for any of them.

## What it is

Rules on the backend look at a project and answer with insights: what needs attention, how serious it is and which
facts it is based on. They are worked out on every request and never stored; only the caller's own dismissals are.
The frontend never scores, sorts, adds up or explains anything itself.

## Who sees it

| Caller | Insights | Dismiss / Undo |
| --- | --- | --- |
| Project member with `VIEW_WORK`, **Viewers too** | yes | yes, for themselves only, while the project is writable |
| Not a member, a workspace admin outside the project too | `404` | `404` |

`canSeeAssistant`: without access the Overview has no Assistant section (and sends no request) and the page shows
`NoWorkAccess`. A completed or archived project has no insights: both places say "The Assistant only looks at active
projects." instead of "No issues found.", without a request.

## Endpoints

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/projects/{projectId}/ai/insights?type=&dismissed=` | `{ insights, today }` |
| PUT | `/projects/{projectId}/ai/insights/{key}/dismissal` | `204`, also when already dismissed |
| DELETE | `/projects/{projectId}/ai/insights/{key}/dismissal` | `204`, also when already undone |

```jsonc
{ "today": "2026-12-17", "insights": [{
  "key": "PRIORITY:TASK:42:<64 hex characters>",
  "type": "PRIORITY",            // DELAY_RISK, BOTTLENECK
  "severity": "WARNING",         // CRITICAL, INFO
  "score": 72, "title": "Raise the priority of Fix checkout",
  "subject": { "type": "TASK", "id": 42, "label": "Fix checkout" },
  "explanation": {
    "factors": [{ "label": "Due date pressure", "value": 2, "weight": 0.6, "contribution": 60 }],
    "sources": [{ "type": "TASK", "id": 42, "label": "Fix checkout", "link": "/workspaces/acme/projects/12/tasks/42" }],
    "ruleVersion": "priority-v1" },
  "suggestedActions": [{ "label": "Raise the priority", "type": "REPRIORITIZE_TASK", "parameters": {}, "requiredPermission": "MANAGE_BACKLOG" }],
  "dismissed": false }] }
```

- The order is the server's: severity, then score. `dismissed=false` (the default) leaves the dismissed ones out,
  `true` answers only those.
- The `key` holds a hash of the facts, so an insight whose facts changed has a new key and comes back after a dismissal.
  Send it back exactly as it came, encoded as one path segment.
- `suggestedActions` only has what the caller may do. They are advice, except `SET_PRIORITY`, `RAISE_TASK_PRIORITY`, `REASSIGN_TASK` and `REPRIORITIZE_TASK` to the top, which have Apply and open a proposal card ([proposals.md](proposals.md)).
- Errors: `404` on PUT for an insight that isn't current any more, `409 CONFLICT` for a change in a read-only project or
  workspace (the backend's sentence is shown), `400` for a malformed key.

## Screens

- **Overview, "Assistant"** ([AssistantCard](../src/components/assistant/AssistantCard.jsx), under Status): the first three
  insights, how many more there are, and Open Assistant. Loading, error (Try again) and "No issues found." are three
  different things.
- **Assistant page** `…/projects/:projectId/assistant`
  ([AssistantPage](../src/components/assistant/AssistantPage.jsx), `assistantPath`): not a tab and in no menu, in
  `OVERVIEW_PAGES`. Priorities (`PRIORITY`), Risks (`DELAY_RISK` and `BOTTLENECK`), then Summaries and Chat
  ([assistant-chat.md](assistant-chat.md), PMP-199). "Show dismissed" adds Dismissed by you, with Undo.
- **Why?** ([WhyPanel](../src/components/assistant/WhyPanel.jsx)): one dialog for both, and for the later risk markers and
  proposals: severity, type, score, the factors table, sources, suggested actions and the rule version, as sent and as
  plain text. A source is a link only when it is a path inside the app (`sourceLink`).

## Dismissing

[useInsightLists](../src/components/assistant/useInsightLists.js) loads both lists in one request each (never one per
section or rule). A row leaves its list only after the `204`; then both lists load again. A failed request keeps the row
and says why; a `404` loads the lists again, because the facts changed. Nothing is stored in the browser. Not
real-time: the lists load with the page and when the window regains focus.

## Delay risks and bottlenecks (PMP-198, backend `ai-docs.md` §13)

Two rules, `delay-risk-v1` (`DELAY_RISK`: an open task with a due date, the active Scrum sprint when it is Behind, a
milestone due within 14 days) and `bottleneck-v1` (`BOTTLENECK`: overloaded person, too much in progress, stuck column,
Kanban WIP exceeded, blocking hub, unassigned sprint work). Scores, factors, severity (WARNING from 40, CRITICAL from 70)
and visibility (workload-based factors and person findings only for PM, PO, SM) are all the backend's; **the frontend
never works any of it out** and never hides or adds a factor itself.

- **Assistant page, Risks** ([AssistantPage](../src/components/assistant/AssistantPage.jsx)): one section with two tabs,
  **Delays** (`DELAY_RISK`) and **Bottlenecks** (`BOTTLENECK`, `RISK_TABS`), each with its own count and empty text. Both
  come from the one list request, so switching tabs asks for nothing. Every row has Why?, its suggested actions and Dismiss.
- **Actions are advice until proposals exist**: each action the backend allowed (it already filtered by permission) that
  has a page is a link that opens it, `insightActionPath` in [utils/insight.js](../src/utils/insight.js):

  | Action | Opens |
  | --- | --- |
  | `REASSIGN_TASK`, `RESCHEDULE_TASK`, `RAISE_TASK_PRIORITY`, `SET_PRIORITY`, `SPLIT_TASK`, `REVIEW_ASSIGNMENT` | the task's page |
  | `REPRIORITIZE_TASK` ("Move to top of backlog"), `MOVE_OUT_OF_SPRINT`, `REVIEW_SPRINT_SCOPE` | the Backlog |
  | `RESCHEDULE_MILESTONE` | the milestone's page |
  | `ADJUST_ALLOCATION` | the Allocations page for that person (`?user=`) |

  An unknown type, or an id that isn't a positive whole number, gives no link; the label is the backend's ("Reassign to Amir (40%)").
  A row shows the first three links (`ROW_LINKS_MAX`: a stuck column or a person with too many tasks can come with one
  per task); the Why? panel links every action, each by its own parameters. Nothing is applied from here.
- **Who it is about**: the backend's risk titles are general ("Task at risk of delay") and the name is `subject.label`
  ("MOB-42 Login page", a person, a milestone). `insightSubjectLabel` puts it under the title in rows (also on the
  Overview card), in the Why? window and the sprint banner, and `insightSpokenName` adds it to the aria-labels of Why?,
  Dismiss / Undo and the action links. Priorities never show it (their title names the task already), and neither does
  any title that holds the label.
- **Risk marker** ([RiskMarker](../src/components/assistant/RiskMarker.jsx)): task list and task responses carry a nullable
  `riskLevel` (`WARNING` / `CRITICAL`, null when none or dismissed), so a board card and the task page's status row show an
  icon with its words in the label without a request per card. A click loads the `DELAY_RISK` insights **once, on that
  click**, matches the `TASK` subject (`taskRiskInsight`) and opens the Why?
  ([TaskRiskProvider](../src/components/assistant/TaskRiskProvider.jsx), around the Board, the task windows and the task
  page; a risk gone by then says so). **Mutation responses have `riskLevel: null`**, so [TaskView](../src/components/tasks/TaskView.jsx)
  keeps the earlier level and reads the task again after a save, a dependency or milestone change, a subtask change and on
  window focus; the Board reloads its tasks after every change anyway.
- **Sprint banner** ([SprintRiskBanner](../src/components/assistant/SprintRiskBanner.jsx)): above the active sprint on the
  Sprints tab, the `SPRINT` subject's delay risk (`sprintRiskInsight`) with its title and Why?; nothing for a sprint on
  track, a closed project or a failed load.
- **Milestones, columns and people**: milestone, column and person findings appear only in the Risks tabs.
- The Overview card still shows the first three of the common sorted list, so risks compete with priorities.
- Not in the frontend: the agent's `risks_and_bottlenecks` read tool, notifications, and the 1,000-task load target
  (measured on the backend).
