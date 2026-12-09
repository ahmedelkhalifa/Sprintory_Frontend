# Report exports (PMP-56; frontend PMP-181)

Summary of the PMP-56 requirements and the **proposed** API contract (Sprint 4 specification; backend PMP-180,
**not built yet**), for the frontend. API in [exportsApi.js](../src/api/exportsApi.js), pure helpers in
[utils/reportExport.js](../src/utils/reportExport.js), the button in
[ExportButton.jsx](../src/components/reports/ExportButton.jsx). Report identifiers and filter names are to be confirmed
when the backend lands.

## What it is

Every report in the Reports tab (Progress, Sprint, Burndown, Velocity, Time, Workload history) can be downloaded as a
**PDF** (for reading and printing, with charts) or as **CSV** (raw numbers; a report with several tables comes as a
**ZIP** of CSVs plus `info.csv`). The file is made on the server from the same report data and role rules as the
screen, with the report's current filters, and is never stored. No new permission: whoever can see a report can export
it, and a file never has more than that person sees (a Developer's Time and Workload history files have only their
own data, whatever is asked).

## Endpoints (proposed)

| Method | Path | Answer |
| --- | --- | --- |
| GET | `/projects/{projectId}/reports/{report}/export?format=pdf\|csv&…the report's filters` | the file |
| GET | `/sprints/{sprintId}/report/export?format=pdf\|csv` | the Sprint report's file |

`report` is `progress`, `burndown`, `velocity`, `time` or `workload-history`. A success is the file itself (not a
URL): `Content-Type` `application/pdf`, `text/csv` or `application/zip`, and `Content-Disposition: attachment;
filename="PMP_progress_2026-12-03.pdf"` (the server must expose the header to the browser for cross-origin requests).

| Status | Meaning | Shown as |
| --- | --- | --- |
| 400 | unknown format or invalid filters | the server's message |
| 403 | no access to the report (a Viewer on Workload history) | the server's message, or "You don't have access to this report." |
| 404 | project or sprint not available (not a member) | the server's message |
| 413 | over 15 s or 20 MB | "This export is too large. Narrow the date range or filters and try again." |
| 429 | more than 10 exports a minute | "Too many exports, try again in a minute." |

## How the frontend does it

- **ExportButton** (one component for all six): an outlined **Export** button with a PDF / CSV menu. While a file is
  being made it shows "Exporting PDF…", is disabled and ignores a second click (a ref guards the time before React
  re-renders). The file is saved only once the whole Blob has arrived; a refusal shows an error snackbar and saves
  nothing. A `200` whose body is JSON is treated as an error too.
- **Requests** go through the shared client with `responseType: "blob"`, so an expired login is refreshed and a JSON
  error inside a Blob is read back (client.js). Empty filters are left out (`exportParams`), so the backend uses the
  same defaults as the screen.
- **File name:** from `Content-Disposition` (`filename*=UTF-8''…` first, never with a folder), else
  `<KEY>_<report>_<today>.<pdf|csv|zip>` with the extension from the response type (`fallbackFileName`, only letters,
  digits, hyphens and underscores).
- **What each report sends:**

| Report | Parameters |
| --- | --- |
| Progress | `from`, `to`, `sprintId`, `milestoneId` (the url's filters); disabled while the date range is invalid |
| Sprint | the chosen sprint (its own route); disabled until its report has loaded |
| Burndown | `sprintId`, `unit`, `days`; disabled until the burndown has loaded |
| Velocity | `limit` (6, the chart's sprints); shown once there is data |
| Time | `from`, `to`, `q`, `sprintId`, `milestoneId`, `userId` (the person open), `groupBy` (`task` / `day`), no paging |
| Workload history | `from`, `to`; disabled while the range is invalid |

## Gaps

- The backend isn't built yet; the button was checked against a stand-in of the contract (all six reports, filters,
  PDF / CSV / ZIP, the fallback name, the loading state, 413 / 429 / 500).
- Report identifiers, filter names (e.g. Time's `groupBy`) and error codes are to be confirmed by the backend.
