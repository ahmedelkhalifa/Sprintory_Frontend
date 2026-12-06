# Workload and overallocation (PMP-53)

Summary of the backend's `docs/workload-docs.md` (merged into the backend's main with PR #41, 5 Dec 2026), for the
frontend. API in [allocationsApi.js](../src/api/allocationsApi.js) (`getWorkload`, plus new fields on
`getTeamCapacitySummary`), pure helpers in [utils/workload.js](../src/utils/workload.js), screens in
[src/components/workload/](../src/components/workload/).

## What it is

A **read-only** view of [allocations](allocations.md): for each person, the total planned share of full time per week
or per day, this project plus their other **active** projects in the workspace (never named). Over 100% is
overallocated. Nothing is saved: no table, permission, notification or write endpoint of its own. Scrum and Kanban.

- Counted: project allocations only (task allocations never add), of live members who are not Viewers, in ACTIVE
  projects. A completed / archived project counts 0. Dates are calendar days, weekends included; "today" is the
  server's date.
- `openTasks` is the person's assigned, open (not in a DONE column) top-level tasks here **now**, whatever the range:
  context only.

| `level` | Total | Shown as |
| --- | --- | --- |
| `NOT_ALLOCATED` | 0% | grey |
| `NORMAL` | 1–80% | plain |
| `NEAR_FULL` | 81–100% | amber, icon, "Near full" for screen readers |
| `OVERALLOCATED` | over 100% | red, icon, "Overallocated" for screen readers |

The level always comes from the server (`workloadLevel` only names it).

## Who sees it

| Caller | `GET /workload` | Team capacity card's workload part |
| --- | --- | --- |
| Project Manager, Product Owner, Scrum Master | `scope: "ALL"`: everyone who can be allocated | overallocated count + three most loaded this week |
| Any other member who isn't a Viewer | `scope: "OWN"`: only their own row | own highest day in the next 8 weeks |
| Viewer only | `403` | none |
| Not a member, **a workspace admin outside the project too** | `404` | none (`workloadScope: null`) |

Stricter than allocations: a workspace admin outside the project may manage allocations but sees no workload. In the
frontend, `canSeeWorkload(project)` is `ALLOCATION_VIEW_OWN` on the project's `permissions` (the admin set doesn't
include it). `canManage` (rebalancing links) is `ALLOCATION_MANAGE` and a writable project and workspace.

## Endpoints

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/projects/{projectId}/workload?granularity=week\|day&from=&to=` | `{ scope, canManage, today, granularity, from, to, people, warnings }` |
| GET | `/projects/{projectId}/team-capacity/summary` | PMP-52's fields plus `workloadScope`, `overallocatedCount`, `topLoadedThisWeek`, `myPeakNext8Weeks` |

```jsonc
// GET …/workload (weekly)
{ "scope": "OWN", "canManage": false, "today": "2027-01-18", "granularity": "week", "from": "2027-01-18", "to": "2027-01-24",
  "people": [{ "userId": 7, "name": "Damir Gabaidullin", "openTasks": 7,
    "buckets": [{ "start": "2027-01-18", "end": "2027-01-24", "thisProject": 60, "otherProjects": 50, "total": 110,
                  "level": "OVERALLOCATED", "peakDates": ["2027-01-21", "2027-01-22", "2027-01-23", "2027-01-24"] }] }],
  "warnings": [{ "userId": 7, "from": "2027-01-21", "to": "2027-01-24", "peak": 110 }] }
// summary, ALL: { "workloadScope": "ALL", "overallocatedCount": 1,
//   "topLoadedThisWeek": [{ "userId": 7, "name": "…", "total": 110, "level": "OVERALLOCATED" }], "myPeakNext8Weeks": null }
// summary, OWN: { "workloadScope": "OWN", "overallocatedCount": null, "topLoadedThisWeek": null,
//   "myPeakNext8Weeks": { "total": 110, "level": "OVERALLOCATED" } }
```

- **Range:** both `from` and `to` or neither. Neither = the server's default: weekly this Monday + 56 days (8 weeks),
  daily today + 28 days. At most 26 weekly buckets or 62 days; otherwise `400 BAD_REQUEST`.
- **A week's number is its busiest day**, not a sum or an average. `peakDates` lists every tied day; the split
  (`thisProject + otherProjects = total`) is the first one's. A daily bucket has one day.
- `people` come sorted by their highest total, then name; everyone has the full list of buckets (zeros included).
- `warnings` merge a person's consecutive days over 100% (even across weeks), with the highest total; never past the
  range's ends. Only the id: the name comes from `people`.
- The summary's 8-week horizon starts **today** (`overallocatedCount`, `myPeakNext8Weeks`); its top three use the whole
  current week.

## How the frontend does it

- **Workload page** ([WorkloadPage](../src/components/workload/WorkloadPage.jsx)) at `…/projects/:projectId/workload`
  (`workloadPath`), **not a tab** (`OVERVIEW_PAGES` in ProjectPage keeps Overview selected). Back to Overview and an
  Allocations button. Title "Workload" or "My workload". Someone who can't see it (`canSeeWorkload`) gets the message
  without a request; `403` / `404` show the same "No workload to show".
- **Controls** ([useWorkload](../src/components/workload/useWorkload.js)): Weekly (default) / Daily, remembered in
  localStorage (`workloadGranularity`, only that). The first load and **Today** send no dates (Today on the default
  range loads it again); **Earlier** / **Later**
  send both dates moved by the range's length (`shiftWorkloadRange`, UTC date arithmetic, so a week stays Monday to
  Sunday). Switching Weekly / Daily goes back to the default range. A change aborts the older request; the previous
  table stays, dimmed, until the new one arrives. Loads again on `ALLOCATIONS_CHANGED` for this project and when the
  window regains focus; nothing is cached.
- **Table** ([WorkloadTable](../src/components/workload/WorkloadTable.jsx)), one for both modes: a sticky name column
  with "● Peak 90%" (`personPeak`, the highest server total shown) and the open tasks, a column per bucket (today's or
  this week's blue with a "Today" / "This week" pill, weekend days grey), scrolls sideways. A cell is the total with a
  thin bar in its level's color (green up to 80%, amber, red); nothing at 0%. Days in a row with the very same
  near-full or overallocated numbers are one tinted bar across their columns ("90% Near full", `workloadRuns`); a
  person with nothing in the period gets one "Not allocated in this period" line. The tooltip has the period, the
  level, "This project 60% + other projects 50% = 110%" and, weekly, the busiest day or the tied days
  (`runTooltipLines` / `bucketTooltipLines`).
- **Warnings** ([WorkloadWarnings](../src/components/workload/WorkloadWarnings.jsx)) above the table: "Name · Over
  100% from 21 Jan to 24 Jan 2027, at most 110%", five then Show all; nothing when there are none.
- **Rebalancing**, only with `canManage`: a warning's Rebalance button and the names in the table open
  `allocationsPath(…, userId)` (`?user=7`) with router state `FROM_WORKLOAD`, so the Allocations page shows **Back to
  Workload**; coming back loads the workload again.
- **Allocations page**: its Workload button is on for `canSeeWorkload`, disabled with a tooltip otherwise.
- **Team capacity card** ([TeamCapacityCard](../src/components/allocations/TeamCapacityCard.jsx)): under PMP-52's
  number, by `workloadScope` (`workloadCardText`): ALL a red "N people are overallocated in the next 8 weeks" (only
  above 0), "Most loaded this week" (up to three) and **Workload**; OWN "My highest day in the next 8 weeks" and **My
  workload**; null or missing (no access, an older backend) nothing. No extra request.

## Gaps

- The page timings in the story (30 members: 8 weeks under 2 s, 62 days under 3 s) still have to be measured with the
  real backend.
- The range isn't in the url: Back to Workload and a reload show the default range again (only Weekly / Daily is
  remembered, as the contract asks).
