# Assistant: insights and "Why?" (PMP-194)

Summary of the backend's `docs/ai-docs.md` (story PMP-192, backend PMP-193), for the frontend. API in
[insightsApi.js](../src/api/insightsApi.js), pure helpers in [utils/insight.js](../src/utils/insight.js), screens in
[src/components/assistant/](../src/components/assistant/). The backend is in its main, **but no production rule is
registered yet**, so the real answer is always an empty list and the screens say so. The rules come with later stories
(priorities, delay risks, bottlenecks) and need no new request here.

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
- `suggestedActions` only has what the caller may do. They are advice here: there is no Apply button yet.
- Errors: `404` on PUT for an insight that isn't current any more, `409 CONFLICT` for a change in a read-only project or
  workspace (the backend's sentence is shown), `400` for a malformed key.

## Screens

- **Overview, "Assistant"** ([AssistantCard](../src/components/assistant/AssistantCard.jsx), under Status): the first three
  insights, how many more there are, and Open Assistant. Loading, error (Try again) and "No issues found." are three
  different things.
- **Assistant page** `…/projects/:projectId/assistant`
  ([AssistantPage](../src/components/assistant/AssistantPage.jsx), `assistantPath`): not a tab and in no menu, in
  `OVERVIEW_PAGES`. Priorities (`PRIORITY`), Risks (`DELAY_RISK` and `BOTTLENECK`), and Chat, a disabled placeholder that
  answers nothing. "Show dismissed" adds Dismissed by you, with Undo.
- **Why?** ([WhyPanel](../src/components/assistant/WhyPanel.jsx)): one dialog for both, and for the later risk markers and
  proposals: severity, type, score, the factors table, sources, suggested actions and the rule version, as sent and as
  plain text. A source is a link only when it is a path inside the app (`sourceLink`).

## Dismissing

[useInsightLists](../src/components/assistant/useInsightLists.js) loads both lists in one request each (never one per
section or rule). A row leaves its list only after the `204`; then both lists load again. A failed request keeps the row
and says why; a `404` loads the lists again, because the facts changed. Nothing is stored in the browser. Not
real-time: the lists load with the page and when the window regains focus.
