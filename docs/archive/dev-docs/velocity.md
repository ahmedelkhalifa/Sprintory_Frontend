# Velocity chart (R17, PMP-42 / PMP-165)

Summary of the velocity part of the backend's `docs/burndown-docs.md` (§4, §7.3; backend PMP-156, merged into the
backend `main`), for the frontend. API call in [velocityApi.js](../src/api/velocityApi.js), pure helpers in
[utils/velocity.js](../src/utils/velocity.js). The burndown (PMP-157) sits next to it in Reports.

## Rules

- **Scrum only.** Reports is a Scrum-only tab (`tabList.js`); a Kanban project has no sprints, and the endpoint
  answers `400` "Sprints are only available in Scrum projects."
- **Read-only, `VIEW_WORK`.** Every project member sees it, Viewers too; nothing can be edited. A workspace admin
  outside the project gets `403` (the Reports tab already shows `NoWorkAccess` then), someone who can't see the
  project `404`.
- **The backend decides everything.** Which sprints, their order and the average all come from the response; the
  frontend never filters or averages.
- **Completed sprints only.** Cancelled, active and planned sprints are never sent, and neither are sprints
  without points (Jira imports).
- **Always story points.** The burndown's unit option (`sprintory.burndownOptions`) never applies here.
- **No partial credit.** A story that wasn't Done when its sprint closed counts 0 (sprints-docs §2).
- **The average is the capacity suggestion's average.** `averageVelocity` equals `averageVelocity` of
  `GET /sprints/{id}/capacity-suggestion`: the same query and calculation.

## Endpoint

| Method and path | Function | Notes |
| --- | --- | --- |
| `GET /projects/{id}/velocity?limit=6` | `getVelocity` | `limit` 1–20, default 6; `400` outside that |

```jsonc
{
  "sprints": [ // the last `limit` completed sprints, oldest first; [] when none
    { "id": 38, "name": "MOB Sprint 1", "committedPoints": 30, "completedPoints": 28, "completedAt": "2026-10-16T14:02:11Z" }
  ],
  "averageVelocity": 30.0, // mean completed points of the last 3 (or fewer); null when none
  "averageOf": 3           // how many sprints the average uses, 0–3
}
```

Errors: `400 BAD_REQUEST` (bad `limit`, Kanban project), `401`, `403 ACCESS_DENIED`, `404 RESOURCE_NOT_FOUND`.

## How the frontend does it

- **Card** in Reports (the `velocity` entry in [reportList.js](../src/components/reports/reportList.js)): a schematic
  of committed / completed bars and the average line with no data ([ReportIllustrations](../src/components/reports/ReportIllustrations.jsx),
  the full chart's colors) and a line on what the report is for; it loads nothing and opens the full report in a
  new browser tab.
- **Full report** (`…/reports/velocity`, [VelocityView](../src/components/reports/VelocityView.jsx)):
  - loads with `limit=6` and again when the window regains focus (`useReloadOnFocus`, not real-time), keeping the
    chart on screen;
  - headed like the burndown: the title with Export on its line and which sprints it covers under it ("Last 3
    completed sprints, in story points"), then one line of numbers over the chart: the average ("21 pts per sprint on
    average", "over the last 3" when the chart shows more sprints) and, in gray, the latest sprint ("SP Sprint 3: 18
    of 27 pts done");
  - on a desktop the chart, its key and the note fill what's left of the screen (`useFillViewport`, 280 to 560px), so
    the page doesn't scroll until the table is opened, which then scrolls into view;
  - no sprints: "Velocity appears after the first completed sprint.";
  - `403`, `404` and `400` as a plain message (a retry wouldn't change them), anything else with Try again.
- **Chart** ([VelocityChart](../src/components/reports/VelocityChart.jsx), Recharts): a Committed (grey) and a
  Completed (primary) bar per sprint, oldest left, the sprint name under each pair (wrapped to its width when they don't fit on one line, `nameLayout`); a dashed line at the average,
  named in the key under the chart ("Average (last 3): 30"). The tooltip shows the closing day (UTC), both values and
  how much of the commitment was done. The chart has an `aria-label` with every sprint's numbers.
- **Table** ([VelocityTable](../src/components/reports/VelocityTable.jsx)): "Show as table" under the chart gives the
  same numbers without a pointer (keyboard, screen readers, phones).
