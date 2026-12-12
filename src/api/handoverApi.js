import api from "./client";

// The handover export of a completed project (PMP-186): a ZIP built in the background. Everything needs ARCHIVE_PROJECT,
// real membership and VIEW_WORK; a non-completed project answers 409. Paths are relative to VITE_API_URL, which already
// has /api/v1, so the job's `downloadUrl` (it starts with /api/v1) is never used.
const exportsPath = (projectId) => `/projects/${projectId}/handover-exports`;

// 202 with the job; the caller's own pending or unexpired package of the same completion comes back instead of a new one.
// 409 while another job of the project is pending
export const requestHandoverExport = (projectId) => api.post(exportsPath(projectId)).then((res) => res.data);

// up to 20 recent jobs, newest first
export const listHandoverExports = (projectId, signal) =>
  api.get(exportsPath(projectId), { signal }).then((res) => res.data);

// { id, projectId, closureSummaryId, requestedBy, status: QUEUED | RUNNING | READY | FAILED | EXPIRED, requestedAt,
// readyAt, expiresAt, sizeBytes, error, downloadUrl }
export const getHandoverExport = (projectId, jobId, signal) =>
  api.get(`${exportsPath(projectId)}/${jobId}`, { signal }).then((res) => res.data);

// the ZIP as a Blob, with the response headers (Content-Disposition names the file)
export const downloadHandoverExport = (projectId, jobId) =>
  api.get(`${exportsPath(projectId)}/${jobId}/download`, { responseType: "blob" });
