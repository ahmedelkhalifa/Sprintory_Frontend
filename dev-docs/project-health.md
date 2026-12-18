# Project health (R24, PMP-184)

Summary of the backend's `docs/project-health-docs.md` (contract written before the code, 9 Dec 2026; backend
PMP-183, acceptance test PMP-185), for the frontend. API in [projectHealthApi.js](../src/api/projectHealthApi.js),
pure helpers in [utils/projectHealth.js](../src/utils/projectHealth.js), screens in
[src/components/health/](../src/components/health/). **The backend isn't built yet**: until it is, the Overview card
shows its load error with Try again and the project lists show no labels.

## What it is

A "Project health" card on the project Overview: one overall label and four risk signals, and the same label on the
workspace's project lists. **Nothing is stored and the frontend counts nothing**: the backend works it out on every
request with the same code as the pages each signal links to, so the numbers always match them. Scrum and Kanban
(Kanban has no sprint). Not real-time: the card loads when the Overview opens and again when the window regains focus.

## Who sees it

| Caller | Card and label | Overallocated people |
| --- | --- | --- |
| Project Manager, Product Owner, Scrum Master | yes | a count (`ALLOCATION_VIEW_ALL`, as on the Workload page) |
| Developer / Member, Viewer | yes | `null`: hidden, and left out of **their** label |
| Not a member, **a workspace admin outside the project too** | `404`; the batch leaves the project out | — |

No new permission: membership (`VIEW_WORK`) is enough. A PM and a Developer can see different labels for the same
project. In the frontend the Overview renders the card only for members (`canOpenProjectChat`, like the charter).

## Endpoints

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/projects/{projectId}/health` | `ProjectHealthResponse` |
| GET | `/workspaces/{workspaceId}/projects/health?ids=12,15,18` | `ProjectHealthResponse[]` in the order of `ids` |

```jsonc
// a Project Manager's view of an active Scrum project
{ "projectId": 12, "lifecycleStatus": "ACTIVE", "today": "2026-12-09", "label": "AT_RISK",
  "reasons": ["OVERDUE_MILESTONES", "OVERDUE_TASKS", "SCHEDULE_CONFLICTS", "OVERALLOCATED_PEOPLE"],
  "signals": { "overdueTasks": 3, "scheduleConflicts": 2, "overallocatedPeople": 2,
    "overdueMilestones": [{ "id": 5, "name": "Beta release", "targetDate": "2026-12-01" }],
    "activeSprint": { "id": 42, "name": "Sprint 3", "burndownStatus": "ON_TRACK" } } }
// a completed (or archived) project, any role: nothing is calculated
{ "projectId": 12, "lifecycleStatus": "COMPLETED", "today": "2026-12-09", "label": "COMPLETED", "reasons": [], "signals": null }
```

- `overallocatedPeople: null` means **hidden**, never 0. `activeSprint` is `null` without an active sprint (always in
  Kanban); its `burndownStatus` is `ON_TRACK` / `AHEAD` / `BEHIND`, or `null` when the sprint has no committed amount.
- The batch takes **1 to 100 ids** (the ids of the shown page; `healthBatchIds` dedupes and caps them) and sends them
  as one comma list. Projects the caller isn't in, that don't exist or are in another workspace are left out without an
  error: that card shows no label. Each answer is exactly what the single endpoint would return to the same person.
- Errors: `400 BAD_REQUEST` for a missing / empty / too long `ids` ("Provide between 1 and 100 project ids.") or a
  non-number; `404 RESOURCE_NOT_FOUND` "Project not found." (single) / "Workspace not found." (batch). No `403`.

## The label

The backend checks these in order and the first match wins; the frontend only maps `label` to text and color
(`healthLabel`; an unknown label shows nothing). It shows as a pill with a dot and the words, so never color alone.

| `label` | When | Shown |
| --- | --- | --- |
| `COMPLETED` / `ARCHIVED` | the project's lifecycle state | neutral "Completed" / "Archived", no signals |
| `AT_RISK` | an overdue milestone, or the active sprint is `BEHIND` | red "At risk" |
| `NEEDS_ATTENTION` | an overdue task, a schedule conflict, or an overallocated person (only when shown to the caller) | amber "Needs attention" |
| `HEALTHY` | none of these | green "Healthy" |

`reasons` lists **every** present signal (not only the deciding one), most serious first: `OVERDUE_MILESTONES`,
`SPRINT_BEHIND`, `OVERDUE_TASKS`, `SCHEDULE_CONFLICTS`, `OVERALLOCATED_PEOPLE`. `healthReasonLines` turns them into
the hover's sentences ("1 overdue milestone", "Sprint 3 is behind schedule", "3 overdue tasks", "2 schedule
conflicts", "2 people overallocated in the next 8 weeks"); Healthy says "No risks found.".

## The signals and their links

The rows come most serious first, like `reasons` (`healthSignalRows`). Each has an icon, its name and a pill with the
count, red for what makes a project "At risk" and amber for the rest; with a count the whole row is the link.

| Row | Same rule as | Pill | Link |
| --- | --- | --- | --- |
| Overdue milestones | the Milestones page's `OVERDUE` | "1 late" (red) | one: its page; several: scrolls to the Overview's Milestones section |
| Sprint (only when `BEHIND`) | the Burndown page's status | "Behind" (red), the sprint's name as the row's name | its burndown (`…/reports/burndown?sprint=&unit=points&days=working`: the status is always counted that way, so the page opens on the same verdict whatever it last showed) |
| Overdue tasks | the task list's `overdueOnly` (top-level, due before today, not in a DONE column) | "3 tasks" (amber) | the Backlog (Scrum) / Board (Kanban) with `?overdueOnly=true`, as the Progress report links it |
| Schedule conflicts | the Timeline's `conflicts` | "2 conflicts" (amber) | the Timeline |
| Overallocated people | the Team capacity card's `overallocatedCount` (next 8 weeks) | "2 people" (amber) | the Workload page |

A signal at 0 shows "None" with a check and no link. The overallocated row is **left out** when the value is `null`
(never "None"). The card doesn't repeat the sprint card: only a sprint that is behind gets a row. Under the title, one
line says the most serious reason (`healthHeadline`): "Alpha release is 2 days late" (days from the milestone's
target date to the response's `today`, never the browser's clock), "2 milestones are late", "Sprint 3 is behind
schedule", "3 tasks are overdue", …, "No risks found", or "This project is completed" / "archived".

## In the frontend

- [ProjectHealthCard](../src/components/health/ProjectHealthCard.jsx): the Overview card, top of the side column.
- [HealthLabel](../src/components/health/HealthLabel.jsx): the label (a [HealthPill](../src/components/health/HealthPill.jsx)
  with a dot, in the label's color on a tint of it) with the reasons in a tooltip, also from the keyboard. Used by the
  card and the lists.
- [useProjectsHealth](../src/hooks/useProjectsHealth.js): one batch request after a list has loaded, again for each
  new page or search; a failure only means no labels. Used by the Projects page's Health column
  ([ProjectsTable](../src/components/projects/ProjectsTable.jsx)) and the home page's Your projects rows
  ([ProjectRows](../src/components/workspace/ProjectRows.jsx)).

## Still to check with the real backend

- The whole feature (PMP-183 not built yet).
- "1,000 tasks: the card under 1 s" (an acceptance criterion, measured by the backend's queries).
