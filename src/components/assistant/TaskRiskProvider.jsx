import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Snackbar } from "@mui/material";
import WhyPanel from "./WhyPanel";
import { TaskRiskContext } from "./TaskRiskContext";
import { listInsights } from "../../api/insightsApi";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { useLatched } from "../../hooks/useLatched";
import { isAbort, errorMessage } from "../../utils/apiError";
import { taskRiskInsight } from "../../utils/insight";

// The one Why? behind every risk marker of a screen (PMP-198): the board, a task window or a task page. A marker only
// knows the task's `riskLevel`; the explanation comes from the DELAY_RISK insights, fetched once per click (never one per
// card) and matched on the TASK subject. Nothing is worked out here. A marker whose risk is gone by then (the facts
// changed since the board loaded) says so instead of opening an empty window.
const TaskRiskProvider = ({ project, children }) => {
  const { workspace } = useWorkspaceAccess();
  const [insight, setInsight] = useState(null);
  const [notice, setNotice] = useState(null);
  const shownNotice = useLatched(notice);
  const request = useRef(null);

  // a newer click, or leaving the screen, drops the answer of an older one
  useEffect(() => () => request.current?.abort(), []);

  const openWhy = useCallback(
    async (taskId) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      try {
        const data = await listInsights(project.id, { type: "DELAY_RISK" }, controller.signal);
        if (controller.signal.aborted) return;
        const found = taskRiskInsight(data, taskId);
        if (found) setInsight(found);
        else setNotice({ severity: "info", text: "This delay risk has changed. Reload to see the current state." });
      } catch (err) {
        if (isAbort(err) || controller.signal.aborted) return;
        setNotice({ severity: "error", text: errorMessage(err, "Couldn't load the explanation. Please try again.") });
      }
    },
    [project.id],
  );

  const value = useMemo(() => ({ openWhy }), [openWhy]);

  return (
    <TaskRiskContext.Provider value={value}>
      {children}
      <WhyPanel insight={insight} onClose={() => setInsight(null)} workspace={workspace} project={project} />
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={shownNotice?.severity ?? "info"} variant="filled" onClose={() => setNotice(null)} sx={{ width: "100%" }}>
          {shownNotice?.text}
        </Alert>
      </Snackbar>
    </TaskRiskContext.Provider>
  );
};

export default TaskRiskProvider;
