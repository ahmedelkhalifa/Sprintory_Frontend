import { useEffect, useLayoutEffect, useState } from "react";
import { DIALOG_EXIT_MS } from "../theme/motion";

// Keeps the last non-null value for `ms` after it turns null, so a window that is only rendered while open
// (`{dialog?.type === "edit" && <EditDialog open={...} />}`) stays mounted long enough to play its close.
// Render from the returned value; pass `open` from the live one.
export const useLatched = (value, ms = DIALOG_EXIT_MS + 40) => {
  // every write is wrapped in a function, so a value that is itself a function (e.g. an action waiting for a
  // confirmation) is stored, not called by React as an initializer or updater
  const [kept, setKept] = useState(() => value);
  // A new value is remembered once it's on screen, before the browser paints. (It used to be a state update during
  // render, which React dropped on a page's first open: the first close then had nothing kept and the window
  // vanished without its close.) While open the live value is returned, so the extra render changes nothing.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one extra render per open; the render-phase version lost it
    if (value != null) setKept(() => value);
  }, [value]);
  useEffect(() => {
    if (value != null) return undefined;
    const timer = setTimeout(() => setKept(null), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return value ?? kept;
};
