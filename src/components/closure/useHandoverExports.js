import { useCallback, useEffect, useState } from "react";
import { PROJECT_STATE_STALE_EVENT } from "../../api/client";
import {
  downloadHandoverExport,
  getHandoverExport,
  listHandoverExports,
  requestHandoverExport,
} from "../../api/handoverApi";
import { HANDOVER_POLL_MS, handoverFileName, isHandoverPending, upsertJob } from "../../utils/closure";
import { errorCode, errorMessage, isAbort } from "../../utils/apiError";
import { saveBlob } from "../../utils/download";

// texts for the handover's refusals; a 409 (a competing job, the project is no longer completed) shows the backend's own
const MESSAGES = {
  ACCESS_DENIED: "You don't have permission to export this project.",
  RESOURCE_NOT_FOUND: "This package is no longer available. Request a new one.",
  CONFLICT: null,
};

/**
 * The project's handover packages (PMP-186): the recent jobs, requesting one and downloading it.
 * { jobs (null while loading), loading, error, actionError, requesting, downloadingId, request(), download(job), reload() }
 * A pending job is asked for every HANDOVER_POLL_MS until it is READY or FAILED, and the asking stops when the page is
 * left. Nothing loads while `enabled` is false.
 */
export const useHandoverExports = (project, { enabled }) => {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const reload = useCallback(() => setLoadVersion((v) => v + 1), []);

  // the list; again when the project's state changed (a reopen invalidates the packages)
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    listHandoverExports(project.id, controller.signal)
      .then((list) => {
        setJobs(list);
        setError("");
      })
      .catch((err) => {
        if (!isAbort(err)) setError(errorMessage(err, "Couldn't load the handover packages. Please try again.", MESSAGES));
      });
    return () => controller.abort();
  }, [project.id, project.status, enabled, loadVersion]);

  // a notification about the package opened while this page is up
  useEffect(() => {
    if (!enabled) return undefined;
    window.addEventListener(PROJECT_STATE_STALE_EVENT, reload);
    return () => window.removeEventListener(PROJECT_STATE_STALE_EVENT, reload);
  }, [enabled, reload]);

  // one pending job at a time per project: ask for it until it is final
  const pendingId = jobs?.find(isHandoverPending)?.id ?? null;
  useEffect(() => {
    if (!enabled || !pendingId) return undefined;
    const controller = new AbortController();
    let timer;
    const poll = async () => {
      try {
        const job = await getHandoverExport(project.id, pendingId, controller.signal);
        setJobs((prev) => upsertJob(prev ?? [], job));
        if (isHandoverPending(job)) timer = setTimeout(poll, HANDOVER_POLL_MS);
      } catch (err) {
        if (isAbort(err)) return;
        // the job or the project changed under us (a reopen drops pending jobs): show the truth from the list
        setError(errorMessage(err, "Couldn't check the package. Please try again.", MESSAGES));
        reload();
      }
    };
    timer = setTimeout(poll, HANDOVER_POLL_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [project.id, pendingId, enabled, reload]);

  const request = async () => {
    if (requesting) return;
    setRequesting(true);
    setActionError("");
    try {
      const job = await requestHandoverExport(project.id);
      setJobs((prev) => upsertJob(prev ?? [], job));
    } catch (err) {
      setActionError(errorMessage(err, undefined, MESSAGES));
      // a package of another manager may be building: the list shows it
      if (errorCode(err) === "CONFLICT") reload();
    } finally {
      setRequesting(false);
    }
  };

  const download = async (job) => {
    if (downloadingId) return;
    setDownloadingId(job.id);
    setActionError("");
    try {
      // the authenticated client, with the relative endpoint (VITE_API_URL already has /api/v1): never the job's downloadUrl
      const res = await downloadHandoverExport(project.id, job.id);
      saveBlob(res.data, handoverFileName(res.headers?.["content-disposition"], `${project.key ?? "project"}-handover.zip`));
    } catch (err) {
      setActionError(errorMessage(err, "Couldn't download the package. Please try again.", MESSAGES));
      // expired, or invalidated by a reopen: the list tells which
      reload();
    } finally {
      setDownloadingId(null);
    }
  };

  return { jobs, loading: enabled && jobs === null && !error, error, actionError, requesting, downloadingId, request, download, reload };
};
