# Allocations (R20, PMP-52)

Summary of the backend's `docs/allocations-docs.md` (contract written before the code, 4 Dec 2026; merged into the
backend's main with PR #40), for the frontend. API in
[allocationsApi.js](../src/api/allocationsApi.js), pure helpers in [utils/allocation.js](../src/utils/allocation.js),
screens in [src/components/allocations/](../src/components/allocations/).

## What it is

An allocation is a **plan**: a whole percent (1–100) of a person's **full working time** for a project, or for a
top-level task inside it, from a start date to an optional end date (none = "until further notice"), with an optional
plain-text note (at most 200 characters). It is not membership, the assignee, sprint capacity (PMP-39) or logged time
(PMP-49). Scrum and Kanban work the same way.

- **Project allocation** (`task: null`) and **task allocation** (`task` set). A task allocation is a breakdown
  **inside** the project allocation and never adds to it.
- **No overlaps** of the same kind and target (project allocations of a person in one project, or allocations of a
  person on one task). Touching periods (one ends on the 10th, the next starts on the 11th) are fine.
- **Over 100% is allowed** across projects; nothing blocks saving. Workload views and overallocation warnings are
  PMP-53 ([workload.md](workload.md)).
- Read-only in a `COMPLETED` / `ARCHIVED` project (`409 CONFLICT`) or an archived workspace (`409 WORKSPACE_ARCHIVED`).

## Permissions

| Permission | Who | Means |
| --- | --- | --- |
| `ALLOCATION_MANAGE` | Project Manager, every workspace admin (also outside the project) | create, edit, delete, the load check; sees everything |
| `ALLOCATION_VIEW_ALL` | Project Manager, Product Owner, Scrum Master | sees every allocation, read-only |
| `ALLOCATION_VIEW_OWN` | every role but Viewer | sees their own; **only holders can be allocated** |

A Viewer has none: no card, no page, no section, no request. Someone outside the project gets `404`. Buttons follow the
responses' `scope` (`ALL` / `OWN`) and `canManage` (which also knows the read-only states); the backend checks again.

## Endpoints

| # | Method | Path | Answer |
| --- | --- | --- | --- |
| 3.1 | GET | `/projects/{projectId}/allocations` | `{ scope, canManage, today, people: [{ user, current, allocations }] }` |
| 3.2 | POST | `/projects/{projectId}/allocations` | `201 { allocation, warnings }` |
| 3.3 | PUT | `/allocations/{allocationId}` | `200 { allocation, warnings }` (replaces percent, dates, note) |
| 3.4 | DELETE | `/allocations/{allocationId}` | `204` (soft; again `404`; no restore) |
| 3.5 | GET | `/projects/{projectId}/allocations/load?userId=&startDate=&endDate=&percent=&taskId=&excludeAllocationId=` | `{ peakDate, thisProject, otherProjects, total, warnings }` |
| 3.6 | GET | `/tasks/{taskId}/allocations` | `{ scope, canManage, allocations }` (a subtask: `400`) |
| 3.7 | GET | `/projects/{projectId}/team-capacity/summary` | `{ scope, canManage, weekStart, weekEnd, allocatedThisWeek, myAllocationThisWeek }` (+ PMP-53's workload fields) |

```jsonc
// POST body (allocationRequest); PUT has the last four only (allocationUpdateRequest): the person and task never change
{ "userId": 7, "taskId": null, "percent": 60, "startDate": "2027-01-05", "endDate": "2027-01-30", "note": "Release crunch" }
// AllocationResponse
{ "id": 31, "projectId": 15, "user": { "id": 7, "name": "Damir Gabaidullin" }, "task": null | { "id", "key", "title" },
  "percent": 60, "startDate": "2027-01-05", "endDate": "2027-01-30" | null, "note": "…" | null }
// AllocationWarning (never blocks saving)
{ "code": "EXCEEDS_PROJECT_ALLOCATION" | "NO_PROJECT_ALLOCATION", "date": "2027-01-12", "taskTotal": 50, "projectPercent": 40 }
```

| Status, `code` | When | Shown as |
| --- | --- | --- |
| `400 VALIDATION_ERROR` | `percent` out of range, missing fields | `fieldErrors` under the fields |
| `400 BAD_REQUEST` | text for a number, end before start, a Viewer / non-member, a subtask or another project's task | the backend's message |
| `409 ALLOCATION_OVERLAP` | an overlapping allocation | its message, which names the existing one; the window stays open |
| `409 CONFLICT` / `WORKSPACE_ARCHIVED` | read-only project / workspace | message, then reload (`canManage` turns false) |
| `403 ACCESS_DENIED` / `404 RESOURCE_NOT_FOUND` | no permission / not visible | our own text |

**The total** (3.5) is the person's **peak** day in the period, as if the planned allocation were saved: project
allocations in this project plus those in every other **active** project of the workspace (never named, only a sum;
completed / archived projects don't count). Task allocations never add to it. `thisProject + otherProjects = total` on
`peakDate`.

Notifications `ALLOCATION_ADDED` / `ALLOCATION_CHANGED` / `ALLOCATION_REMOVED` (category `PROJECT_MEMBERSHIP`) go to
the allocated person; kind `PROJECT` opens the Allocations page, `TASK` the task. Audit actions `ALLOCATION_CREATED` /
`ALLOCATION_UPDATED` / `ALLOCATION_DELETED` (area `PROJECT`, the target is the person; fields `task`, `percent`,
`startDate`, `endDate`, `note`).

## How the frontend does it

- **Team capacity card** ([TeamCapacityCard](../src/components/allocations/TeamCapacityCard.jsx)) on the Overview's
  side column, for anyone who can see allocations (a workspace admin outside the project too): `scope: "ALL"` shows
  "N people allocated this week" and **Allocations**, `OWN` "My allocation this week: N%" and **My allocations**
  (`teamCapacityText`). PMP-53 adds its workload part under it ([workload.md](workload.md)).
- **Allocations page** ([AllocationsPage](../src/components/allocations/AllocationsPage.jsx)) at
  `…/projects/:projectId/allocations` (`allocationsPath`), **not a tab** (Overview stays selected, like a milestone's
  page), with Back to Overview (Back to Workload when opened from there) and a Workload button (only for members who
  can see workload). Title "Allocations" or "My allocations".
  One card per person ([PersonAllocationCard](../src/components/allocations/PersonAllocationCard.jsx)): name, "N
  allocation periods", "Total allocation" = the project allocation running today (`current`, 0% without one) with a
  bar (green up to 80%, amber above, `currentPercentTone`), Allocate and the chevron. Expanding shows a table
  Allocation | Start | End ("Ongoing" without one) | Status (Active green / Planned grey / Ended light grey with a
  dot, `allocationStatus` against the response's `today`) in the backend's order; ended rows greyed, a task one with
  the task's key (a link) and title under its share, the note as plain text, Edit / Remove for `canManage`. `?user=7` shows only that person, expanded (PMP-53's "rebalance" link).
  `403` shows "No allocations to show", `404` "Project not found".
- **Allocation window** ([AllocationDialog](../src/components/allocations/AllocationDialog.jsx)): Person (create
  only, from the page's rows, so never a Viewer), Percent (number field, 1–100), Start date (today by default), End
  date with **Until further notice**, Note (counter). `validateAllocation` runs first. While the values are complete
  (`allocationLoadParams`), the load check runs 300 ms after the last change; an older answer is dropped. The line
  "This project 60% + other projects 50% = 110%" (`allocationLoadLine`) names the peak day and is amber over 100%, but
  Save stays enabled; each warning in words (`allocationWarningText`). After a save the warnings come again in a toast.
- **Task page** ([TaskAllocations](../src/components/allocations/TaskAllocations.jsx), in `TaskView`, so never on a
  subtask): the task's allocations with the person's name (`OWN`: only the caller's, titled "My allocations"),
  Allocate / Edit / Remove for `canManage`. Allocate suggests the task's start and due dates when it has both.
- Shared actions in [useAllocationActions](../src/components/allocations/useAllocationActions.jsx); every write fires
  `ALLOCATIONS_CHANGED` and an open task section of that project reloads.

## Gaps

- The screens were built from the contract and checked against a stand-in of it, before the backend was merged.
