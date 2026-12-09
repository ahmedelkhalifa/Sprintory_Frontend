import api from "./client";
import { exportFileName, exportParams, isErrorBody } from "../utils/reportExport";
import { localIsoDate } from "../utils/timeLog";

// Report exports (PMP-56, frontend PMP-181; backend contract proposed, endpoints confirmed when the backend lands).
// The file comes back as a Blob through the shared client, so an expired login is refreshed and a JSON error inside a
// Blob is read back (client.js). Answers { blob, fileName }; the caller saves it. Nothing is stored on the server.

const download = async (url, { format, params, projectKey, report }) => {
  const res = await api.get(url, { params: { ...exportParams(params), format }, responseType: "blob" });
  const contentType = res.headers?.["content-type"];
  // an error the server sent with 200 is still an error: read its message, save nothing
  if (isErrorBody(contentType)) {
    let data = {};
    try {
      data = JSON.parse(await res.data.text());
    } catch {
      // no message to show
    }
    const error = new Error(data.message ?? "Export failed");
    error.response = { status: res.status, data };
    throw error;
  }
  const fileName = exportFileName({
    disposition: res.headers?.["content-disposition"],
    contentType,
    format,
    projectKey,
    report,
    today: localIsoDate(),
  });
  return { blob: res.data, fileName };
};

// a project report: progress, burndown, velocity, time or workload-history, with that report's current filters
export const exportProjectReport = (project, report, format, params = {}) =>
  download(`/projects/${project.id}/reports/${report}/export`, { format, params, projectKey: project.key, report });

// the Sprint report of one sprint
export const exportSprintReport = (project, sprint, format) =>
  download(`/sprints/${sprint.id}/report/export`, {
    format,
    projectKey: project.key,
    report: `sprint-${sprint.id}`,
  });
