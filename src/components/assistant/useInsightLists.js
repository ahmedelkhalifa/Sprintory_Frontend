import { useCallback, useRef, useState } from "react";
import { dismissInsight, listInsights, restoreInsight } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { DISMISS_MESSAGES } from "../../utils/insight";
import { errorCode, errorMessage } from "../../utils/apiError";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";

const LOAD_FALLBACK = "Couldn't load the insights.";

// the list without the rows that moved to the other one. A row is left out only of the very answer it was in, so the
// next load always decides again
const withoutMoved = (data, moved) =>
  data && { ...data, insights: data.insights.filter(({ key }) => !moved.some((m) => m.key === key && m.data === data)) };

// The Assistant page's two lists, what the caller still sees and what they dismissed (loaded only while
// `showDismissed`), and moving an insight between them. A row leaves its list only after the backend said yes, then both
// load again. Nothing is kept in the browser: the dismissals are the caller's own, on the backend.
// `onMoved(key, dismissed)` runs after a change that worked, `onStale` when the insight wasn't current any more. A refusal
// in a read-only project also loads the project again (api/client.js).
export const useInsightLists = ({ projectId, enabled, showDismissed, onMoved, onStale }) => {
  const active = useAsync((signal) => listInsights(projectId, {}, signal), [projectId], {
    enabled,
    fallback: LOAD_FALLBACK,
  });
  const dismissed = useAsync((signal) => listInsights(projectId, { dismissed: true }, signal), [projectId], {
    enabled: enabled && showDismissed,
    fallback: LOAD_FALLBACK,
  });
  const { reload: reloadActive } = active;
  const { reload: reloadDismissed } = dismissed;
  useReloadOnFocus(reloadActive, reloadDismissed);

  const [moved, setMoved] = useState([]);
  // the keys being saved: their buttons wait. The ref stops a second click before React has rendered
  const [saving, setSaving] = useState([]);
  const inFlight = useRef(new Set());
  const [notice, setNotice] = useState(null);

  const move = async (insight, dismiss) => {
    const { key } = insight;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    setSaving([...inFlight.current]);
    const { data } = dismiss ? active : dismissed;
    try {
      await (dismiss ? dismissInsight : restoreInsight)(projectId, key);
      setMoved((prev) => [...prev, { key, data }]);
      setNotice({ severity: "success", text: dismiss ? "Dismissed, only for you." : "The insight is back in your list." });
      onMoved?.(key, dismiss);
      reloadActive();
      reloadDismissed();
    } catch (err) {
      const code = errorCode(err);
      const stale = code === "RESOURCE_NOT_FOUND";
      setNotice({
        severity: stale ? "info" : "error",
        text: errorMessage(err, "Couldn't save it. Please try again.", DISMISS_MESSAGES),
      });
      if (stale) {
        onStale?.();
        reloadActive();
        reloadDismissed();
      }
    } finally {
      inFlight.current.delete(key);
      setSaving([...inFlight.current]);
    }
  };

  return {
    active: { ...active, data: withoutMoved(active.data, moved) },
    dismissed: { ...dismissed, data: withoutMoved(dismissed.data, moved) },
    isSaving: (key) => saving.includes(key),
    dismiss: (insight) => move(insight, true),
    restore: (insight) => move(insight, false),
    notice,
    clearNotice: useCallback(() => setNotice(null), []),
  };
};
