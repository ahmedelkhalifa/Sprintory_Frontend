# Burndown chart (R17, PMP-42 / PMP-157)

Summary of the burndown part of the backend's `docs/burndown-docs.md` (§3, §7.1, §7.2; backend PMP-156, merged into
the backend `main`), for the frontend. API call in [burndownApi.js](../src/api/burndownApi.js), pure helpers in
[utils/burndown.js](../src/utils/burndown.js).

## Rules

- **Scrum only.** Reports is a Scrum-only tab (`tabList.js`); a Kanban project has no sprints.
- **Read-only, `VIEW_WORK`.** Every project member sees it, Viewers too. A workspace admin outside the project sees
  `NoWorkAccess`.
- **The backend calculates everything:** the ideal and actual lines, the summary and the status. The frontend only
  draws the response.
- **Started sprints only:** the active one and ended ones, never a planned one.
- **Dates are UTC.** "Today" is the response's `today`, not the browser's date.

## Endpoint

| Method and path | Function | Notes |
| --- | --- | --- |
| `GET /sprints/{id}/burndown?unit=&days=` | `getBurndown` | `unit`: `points` (default) / `tasks`; `days`: `working` (default) / `calendar` |

The response has `sprintStatus`, `today`, `unit`, `days`, `hasDailyData`, four arrays of the same length (`dates`,
`ideal`, `actual`, `scopeChanges`), `summary` (`committed`, `currentScope`, `scopeChange`, `done`, `remaining`,
`daysLeft`, `unestimatedTasks`) and `status` (`ON_TRACK` / `AHEAD` / `BEHIND` / `null`).

- Index 0 of the arrays is the **Start** point. It shares its date with the next entry, so the chart's x value is the
  index.
- `null` in `actual` means no value, never 0. A Jira-imported sprint has no ideal line (all `null`).

Errors: `400 BAD_REQUEST` (bad `unit` / `days`), `401`, `403 ACCESS_DENIED`, `404 RESOURCE_NOT_FOUND`,
`409 CONFLICT` (planned sprint).

## How the frontend does it

- **Reports** (`…/reports`, [ReportsTab](../src/components/reports/ReportsTab.jsx), route `ProjectReportsPage`) is a
  grid of cards, one per entry in [reportList.js](../src/components/reports/reportList.js). A card opens
  `…/reports/{id}` in a new browser tab; an unknown id goes back to the cards.
- **Adding a report:** one entry in `REPORTS`: `id`, `title`, `description` and `Illustration` (the card) and `View`
  (the full page, it gets `projectId`).
- **Card:** a schematic burndown with no data ([ReportIllustrations](../src/components/reports/ReportIllustrations.jsx):
  the dashed ideal line, the actual line going down day to day, a weekend band, in the full chart's colors) and a line on
  what the report is for. It loads nothing.
- **Sprints** ([useStartedSprints](../src/components/reports/useStartedSprints.js)): `listSprints` +
  `listAllEndedSprints` (every page of the history). The default is the active sprint, else the one that ended last (`completedAt`).
- **Full report** ([BurndownView](../src/components/reports/BurndownView.jsx)): the sprint is `?sprint=` in the url
  (a `404` falls back to the default, a `409` shows "Sprint has not started."). Unit and days are kept in
  localStorage (`sprintory.burndownOptions`); a link's `?unit=&days=` wins over them without being saved
  (`linkedOptions`; the health card's "Behind" row sends `points` / `working`, what the health status is counted in),
  and changing either menu saves what's on screen and drops them from the url. `hasDailyData: false` shows "No daily data for this sprint".
- **Header:** like the Sprint report's: "Burndown · " and the sprint's name as the picker
  ([SprintPicker](../src/components/reports/SprintPicker.jsx)), under it the state, the dates and the time left
  (`daysLeft`, "7 working days left" in that mode) or how it ended (`sprintFactsText`); on the right a Points / Tasks
  switch, Working / Calendar days, Sprint report and Export.
- **Summary** ([BurndownSummary](../src/components/reports/BurndownSummary.jsx)), one line over the chart: `remaining`
  ("27 pts left"), the `status` with the ideal line's value for `today` ("22.5 pts should be left by today", read from
  `ideal`, not worked out), then done, scope and commitment in gray; under it the tasks without an estimate.
- **Not real-time:** the preview and the report load again when the window regains focus.
- **Board:** "View burndown" is in [SprintBoardHeader](../src/components/board/SprintBoardHeader.jsx).
