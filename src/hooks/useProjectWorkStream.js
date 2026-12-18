import { useEffect, useRef } from "react";
import api, { AUTH_EXPIRED_EVENT, PROJECT_STATE_STALE_EVENT, refreshSession } from "../api/client";

const FIRST_RETRY = 1000;
const MAX_RETRY = 30000;
const COALESCE_MS = 200;

/** Project-scoped invalidations. REST is authoritative; never patch remote changes into optimistic state. */
export const useProjectWorkStream = ({ projectId, enabled, paused, onChange }) => {
  const latest = useRef({ paused, onChange });
  const flush = useRef(null);
  useEffect(() => {
    latest.current = { paused, onChange };
    if (!paused) flush.current?.();
  }, [paused, onChange]);

  useEffect(() => {
    if (!enabled || !projectId) return undefined;
    let source = null;
    let reconnectTimer = null;
    let updateTimer = null;
    let delay = FIRST_RETRY;
    let dirty = false;
    let stopped = false;

    const schedule = () => {
      if (stopped || !dirty || latest.current.paused || updateTimer !== null) return;
      updateTimer = setTimeout(() => {
        updateTimer = null;
        if (stopped || latest.current.paused) return;
        dirty = false;
        latest.current.onChange();
      }, COALESCE_MS);
    };
    flush.current = schedule;
    const invalidate = () => {
      dirty = true;
      schedule();
    };
    const connect = () => {
      if (stopped) return;
      const es = new EventSource(`${api.defaults.baseURL}/projects/${projectId}/work-stream`, { withCredentials: true });
      source = es;
      es.onopen = () => {
        if (stopped || source !== es) return;
        delay = FIRST_RETRY;
        invalidate(); // no replay; covers first-load race and every reconnect
      };
      es.addEventListener("work-changed", invalidate);
      es.addEventListener("access-revoked", () => {
        stopped = true;
        es.close();
        clearTimeout(updateTimer);
        clearTimeout(reconnectTimer);
        window.dispatchEvent(new Event(PROJECT_STATE_STALE_EVENT));
        latest.current.onChange();
      });
      es.onerror = async () => {
        if (stopped || source !== es || es.readyState !== EventSource.CLOSED) return;
        es.close();
        try {
          await refreshSession();
        } catch (err) {
          if (stopped) return;
          if (err.response?.status === 401) {
            window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
            return;
          }
        }
        if (stopped) return;
        reconnectTimer = setTimeout(connect, delay);
        delay = Math.min(delay * 2, MAX_RETRY);
      };
    };
    connect();
    return () => {
      stopped = true;
      flush.current = null;
      source?.close();
      clearTimeout(reconnectTimer);
      clearTimeout(updateTimer);
    };
  }, [projectId, enabled]);
};
