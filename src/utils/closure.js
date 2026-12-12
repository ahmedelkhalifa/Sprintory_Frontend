import { PERMISSIONS } from "../constants/projects.js";
import { can, isProjectCompleted } from "./project.js";
import { canOpenProjectChat } from "./chat.js";

// Closure summary and handover helpers (PMP-186). Pure, so they are tested without a browser.

// the handover job's states: pending ones are still being built, the others are final
export const HANDOVER_PENDING = ["QUEUED", "RUNNING"];
export const isHandoverPending = (job) => HANDOVER_PENDING.includes(job?.status);

// how often a pending job is asked for (the backend asks for 3 to 5 seconds)
export const HANDOVER_POLL_MS = 4000;

// Request, status and download need ARCHIVE_PROJECT, real membership (an admin outside the project can manage the state
// but not export its private work) and VIEW_WORK; the project has to be completed too
export const canUseHandover = (project) =>
  can(project, PERMISSIONS.ARCHIVE_PROJECT) && can(project, PERMISSIONS.VIEW_WORK) && canOpenProjectChat(project);

// the export can be requested only for a completed project; an archived completed one can only be restored first
export const canRequestHandover = (project) => canUseHandover(project) && isProjectCompleted(project);

// a ready package that is still valid at `now` (the backend refuses an expired one at once, before its job turns EXPIRED)
export const isHandoverDownloadable = (job, now = Date.now()) =>
  job?.status === "READY" && (job.expiresAt == null || Date.parse(job.expiresAt) > now);

/**
 * What the handover panel shows, from the project's jobs (newest first) and the latest summary's id:
 * { pending, ready, last } - the job being built, the newest still-valid package of this completion, and the newest
 * job of this completion (its failure or expiry is explained). Jobs of an earlier completion are ignored.
 */
export const handoverView = (jobs = [], summaryId = null, now = Date.now()) => {
  const mine = jobs.filter((job) => summaryId == null || job.closureSummaryId === summaryId);
  return {
    pending: mine.find(isHandoverPending) ?? null,
    ready: mine.find((job) => isHandoverDownloadable(job, now)) ?? null,
    last: mine[0] ?? null,
  };
};

// replaces the job with the same id (newest first stays), or puts a new one in front
export const upsertJob = (jobs, job) =>
  jobs.some((j) => j.id === job.id) ? jobs.map((j) => (j.id === job.id ? job : j)) : [job, ...jobs];

// the file name in a Content-Disposition header, or the fallback (the header may not be readable across origins)
export const handoverFileName = (disposition, fallback) => {
  const text = typeof disposition === "string" ? disposition : "";
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(text)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // a broken encoding: the plain name below
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(text)?.[1];
  return plain?.trim() || fallback;
};

// "18.2 KB", "3.4 MB"
export const formatBytes = (bytes) => {
  if (bytes == null || !Number.isFinite(Number(bytes))) return "";
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

// how a task of the summary reads: delivered, closed as Won't do, or just not delivered
export const closureTaskResult = (task) => {
  if (task.delivered) return "Delivered";
  return task.closedAsWontDo ? "Won't do" : "Not delivered";
};

// the summary's tasks with the undelivered first (what the reader looks for), each group in its saved order
export const closureTasksSorted = (tasks = []) => [
  ...tasks.filter((task) => !task.delivered),
  ...tasks.filter((task) => task.delivered),
];

// "16" or "16.5" (one decimal at most), "-" when there is no sample
export const averageVelocityLabel = (summary) => {
  if (summary?.averageVelocity == null || !summary.averageOf) return "No completed sprints with points";
  const value = Number(summary.averageVelocity);
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${text} points (last ${summary.averageOf} sprint${summary.averageOf === 1 ? "" : "s"})`;
};
