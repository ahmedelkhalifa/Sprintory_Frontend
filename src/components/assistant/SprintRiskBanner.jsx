import { useState } from "react";
import { Alert, Button, Typography } from "@mui/material";
import WhyPanel from "./WhyPanel";
import { listInsights } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import {
  canSeeAssistant,
  closedProjectText,
  insightSeverity,
  insightSpokenName,
  insightSubjectLabel,
  sprintRiskInsight,
} from "../../utils/insight";

const ALERT_SEVERITY = { CRITICAL: "error", WARNING: "warning" };

// The active sprint's delay risk (PMP-198, R35): a banner with the backend's own title (the points likely to be missed)
// and its "Why?", only while the backend has such an insight for this sprint, so nothing for a sprint on track, for
// someone without work access or in a completed / archived project. The risk is advice: it is loaded quietly, and a
// failed load shows nothing rather than a false "on track". Not real-time: it loads with the page and on window focus.
const SprintRiskBanner = ({ workspace, project, sprint }) => {
  const enabled = canSeeAssistant(project) && !closedProjectText(project);
  const state = useAsync((signal) => listInsights(project.id, { type: "DELAY_RISK" }, signal), [project.id], { enabled });
  useReloadOnFocus(state.reload);
  const [why, setWhy] = useState(null);
  const insight = enabled ? sprintRiskInsight(state.data, sprint.id) : null;
  if (!insight) return null;

  return (
    <>
      <Alert
        severity={ALERT_SEVERITY[insight.severity] ?? "info"}
        // the word backs the color
        aria-label={`${insightSeverity(insight.severity).text}: ${insightSpokenName(insight)}`}
        action={
          <Button color="inherit" size="small" aria-haspopup="dialog" onClick={() => setWhy(insight)}>
            Why?
          </Button>
        }
        sx={{ overflowWrap: "anywhere" }}
      >
        {insight.title}
        {/* which sprint, when the title is general */}
        {insightSubjectLabel(insight) && (
          <Typography component="span" variant="body2" sx={{ display: "block", opacity: 0.8 }}>
            {insightSubjectLabel(insight)}
          </Typography>
        )}
      </Alert>
      <WhyPanel insight={why} onClose={() => setWhy(null)} workspace={workspace} project={project} />
    </>
  );
};

export default SprintRiskBanner;
