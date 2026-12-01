import { useEffect } from "react";

// reports are not real-time, so they load again when the window regains focus.
// both arguments must be stable, like useAsync's reload
export const useReloadOnFocus = (reloadSprints, reloadBurndown) => {
  useEffect(() => {
    const reload = () => {
      reloadSprints();
      reloadBurndown();
    };
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, [reloadSprints, reloadBurndown]);
};
