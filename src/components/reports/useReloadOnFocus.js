import { useEffect } from "react";

// reports are not real-time, so they load again when the window regains focus.
// the second reload is optional (the burndown reloads its sprints and the chart, the velocity only the chart);
// both must be stable, like useAsync's reload
export const useReloadOnFocus = (reload, reloadMore) => {
  useEffect(() => {
    const reloadAll = () => {
      reload();
      reloadMore?.();
    };
    window.addEventListener("focus", reloadAll);
    return () => window.removeEventListener("focus", reloadAll);
  }, [reload, reloadMore]);
};
