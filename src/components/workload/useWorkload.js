import { useEffect, useState } from "react";
import { ALLOCATIONS_CHANGED, getWorkload } from "../../api/allocationsApi";
import { useAsync } from "../../hooks/useAsync";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import {
  DEFAULT_WORKLOAD_GRANULARITY,
  WORKLOAD_ERROR_MESSAGES,
  WORKLOAD_GRANULARITY_KEY,
  shiftWorkloadRange,
  workloadGranularityOf,
  workloadParams,
} from "../../utils/workload";

const storedGranularity = () => {
  try {
    return workloadGranularityOf(localStorage.getItem(WORKLOAD_GRANULARITY_KEY));
  } catch {
    return DEFAULT_WORKLOAD_GRANULARITY; // storage blocked: Weekly each time
  }
};

// The Workload page's data (PMP-53 §4): Weekly or Daily (remembered in this browser) and the range shown. The range
// starts as null, which asks the server for its default starting today; Earlier / Later send both dates moved by
// the range's length. Every change asks again, and the older request is cancelled so its answer never lands.
// Loads again when an allocation of this project changes and when the window regains focus (never cached).
export const useWorkload = (projectId) => {
  const [granularity, setGranularity] = useState(storedGranularity);
  // null = the server's default range (the first load and Today); else { from, to }
  const [range, setRange] = useState(null);

  // useAsync's effect runs after the render whenever one of these values changes, and aborts the request before
  const state = useAsync(
    (signal) => getWorkload(projectId, workloadParams(granularity, range), signal),
    [projectId, granularity, range?.from ?? null, range?.to ?? null],
    { fallback: "Couldn't load the workload. Please try again.", messages: WORKLOAD_ERROR_MESSAGES },
  );
  const { reload } = state;

  // an allocation of this project was created, changed or deleted (e.g. while rebalancing in another tab)
  useEffect(() => {
    const onChange = (event) => {
      if (event.detail?.projectId === projectId) reload();
    };
    window.addEventListener(ALLOCATIONS_CHANGED, onChange);
    return () => window.removeEventListener(ALLOCATIONS_CHANGED, onChange);
  }, [projectId, reload]);
  useReloadOnFocus(reload);

  // the last table stays on screen, dimmed, while the next range loads, so moving doesn't blank the page.
  // Remembered while rendering (no effect needed): a new answer replaces it at once
  const [last, setLast] = useState(null);
  if (state.data && state.data !== last) setLast(state.data);
  const data = state.data ?? (state.error ? null : last);

  // where Earlier / Later start from: the range asked for, or the server's default once it has answered
  const current = range ?? (state.data && { from: state.data.from, to: state.data.to });

  const changeGranularity = (next) => {
    if (!next || next === granularity) return;
    setGranularity(next);
    setRange(null); // each one has its own default range, starting today
    try {
      localStorage.setItem(WORKLOAD_GRANULARITY_KEY, next);
    } catch {
      // storage blocked: kept for this visit only
    }
  };

  return {
    data,
    // true while a new answer is on its way (the shown table may be the previous one)
    loading: state.loading,
    error: state.error,
    errorCode: state.errorCode,
    reload,
    granularity,
    changeGranularity,
    canMove: Boolean(current),
    move: (direction) => current && setRange(shiftWorkloadRange(current, direction)),
    // back to the server's default range; already there, it loads the latest numbers instead
    showToday: () => (range === null ? reload() : setRange(null)),
  };
};
