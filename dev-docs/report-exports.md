# Report exports (PMP-56; frontend PMP-181)

Summary of the backend's `docs/report-exports-docs.md` (PMP-180, backend PR #44, merged 10 Dec 2026), for the frontend. API in
[exportsApi.js](../src/api/exportsApi.js), pure helpers in [utils/reportExport.js](../src/utils/reportExport.js), the
button in [ExportButton.jsx](../src/components/reports/ExportButton.jsx).

## What it is

Every report in the Reports tab (Progress, Sprint, Burndown, Velocity, Time, Workload history) can be downloaded as a
**PDF** (for reading and printing, with charts) or as **CSV** (raw numbers; a report with several tables comes as a
**ZIP** of CSVs plus `info.csv`). The file is made on the server from the same report data and role rules as the
screen, with the report's current filters, and is never stored. No new permission: whoever can see a report can export
it, and a file never has more than that person sees (a Developer's Time and Workload history files have only their
own data, whatever is asked). Every export is written to the audit log as `REPORT_EXPORTED`.

## Endpoints

All `GET`, prefix `/api/v1`, with `format=pdf|csv`:

| Path | Other parameters | CSV answer |
| --- | --- | --- |
| `/projects/{projectId}/reports/progress/export` | `from`, `to`, `sprintId`, `milestoneId` | ZIP |
| `/sprints/{sprintId}/report/export` | none | ZIP |
| `/projects/{projectId}/reports/burndown/export` | `sprintId` (required), `unit=points\|tasks`, `days=working\|calendar` | ZIP |
| `/projects/{projectId}/reports/velocity/export` | `limit` (default 6, 1–20) | CSV |
| `/projects/{projectId}/reports/time/export` | `from`, `to`, `q`, `userId`, `taskId`, `sprintId`, `milestoneId`, `groupBy=task\|day` (default `task`); `page` / `size` ignored | ZIP |
| `/projects/{projectId}/reports/workload-history/export` | `from`, `to` | ZIP |

Defaults and validation are the screen's. Unknown query parameters are refused (`400`), except Time's `page` and
`size`. A success is the file itself (not a URL): `Content-Type` `application/pdf`, `text/csv;charset=UTF-8` or
`application/zip`, and `Content-Disposition: attachment; filename="PMP_progress_2026-12-03.pdf"` (exposed to the
browser by the backend's CORS setup). File names use the server's date; the Sprint file uses the sprint's id.

| Status | Meaning | Shown as |
| --- | --- | --- |
| 400 | unknown format, report or parameter, or invalid filters | the server's message |
| 401 | not signed in | the client refreshes the login and retries |
| 403 | no access to the report (a Viewer on Workload history) | the server's message, or "You don't have access to this report." |
| 404 | project or sprint not available (not a member, or a Burndown sprint of another project) | the server's message |
| 409 | the report doesn't exist yet (a planned sprint) | the server's message |
| 413 `EXPORT_TOO_LARGE` | the file or its input is over the size limit (20 MiB output) | "This export is too large. Narrow the date range or filters and try again." |
| 429 `EXPORT_RATE_LIMIT` | more than 10 exports a minute by one person | "Too many exports, try again in a minute." |
| 503 `SERVICE_UNAVAILABLE` | took longer than 15 s, or both export workers busy | the server's message ("The export took too long…" / "The export service is busy…") |
| 500 | generation or audit failure | the server's message, else "Couldn't export the report. Please try again." |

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

- The audit log page has no own label or filter option for `REPORT_EXPORTED` yet; it shows through the generic
  fallback ([constants/audit.js](../src/constants/audit.js)).
