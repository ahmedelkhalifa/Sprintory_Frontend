import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import OverviewSection, { CardAction } from "../projects/overview/OverviewSection";
import OverviewEmpty from "../projects/overview/OverviewEmpty";
import { CARD_PX } from "../projects/overview/cardLayout";
import LoadState from "../general/LoadState";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import InsightRow from "./InsightRow";
import WhyPanel from "./WhyPanel";
import RinMark from "./rin/RinMark";
import { listInsights } from "../../api/insightsApi";
import { getLatestSummary } from "../../api/summariesApi";
import { useAsync } from "../../hooks/useAsync";
import { reveal } from "../../theme/motion";
import { assistantPath, closedProjectText, moreInsightsText, topInsights } from "../../utils/insight";
import { fromNow } from "../../utils/format";
import { isBasicSummary, summaryPreview } from "../../utils/summary";
import { RIN_NAME } from "../../utils/assistantChat";

// the first lines of the latest project summary (PMP-199), under the insights. It only reads what someone generated:
// opening the Overview never asks the model. None yet, or a failed read, shows nothing: the insights stay the card
const LatestSummary = ({ workspace, project }) => {
  const state = useAsync((signal) => getLatestSummary(project.id, "PROJECT", {}, signal), [project.id], {
    fallback: "",
  });
  const summary = state.data?.summary;
  if (!summary) return null;
  return (
    <Box sx={{ px: CARD_PX, pt: 1.5, pb: 2, borderTop: 1, borderColor: "divider", ...reveal(1) }}>
      <Typography variant="caption" component="h3" sx={{ fontWeight: 600, color: "text.secondary" }}>
        Project summary
        {summary.generatedAt && ` · ${fromNow(summary.generatedAt)}`}
        {isBasicSummary(summary) && " · Basic"}
      </Typography>
      <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
        {summaryPreview(summary)}
      </Typography>
      <Link component={RouterLink} to={assistantPath(workspace, project)} underline="hover" variant="body2" sx={{ mt: 0.5, display: "inline-block" }}>
        Read the summary
      </Link>
    </Box>
  );
};

// The Overview's Rin section (PMP-194): the first three insights the caller hasn't dismissed, in the server's
// order, each with its "Why?", and the way to Rin's page (which is in no menu). A failed load is an error with
// Try again, never "No issues found."; a completed or archived project says why there is nothing. Not real-time: it loads
// with the Overview and again when the window regains focus, like the Status above it. Under them the latest project
// summary's first lines (PMP-199).
const AssistantCard = ({ workspace, project }) => {
  const closed = closedProjectText(project);
  const state = useAsync((signal) => listInsights(project.id, {}, signal), [project.id], {
    enabled: !closed,
    fallback: "Couldn't load the insights.",
  });
  useReloadOnFocus(state.reload);
  const [why, setWhy] = useState(null);
  const insights = topInsights(state.data);
  const more = moreInsightsText(state.data);

  const content = () => {
    if (closed) return <OverviewEmpty title={closed} />;
    if (!state.data) {
      return <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} px={CARD_PX} avatar={false} />;
    }
    if (insights.length === 0) return <OverviewEmpty title="No issues found." />;
    return (
      <Box sx={{ pb: 1, ...reveal(0) }}>
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {insights.map((insight, index) => (
            <InsightRow
              key={insight.key}
              insight={insight}
              px={CARD_PX}
              divider={index < insights.length - 1}
              onWhy={setWhy}
            />
          ))}
        </Box>
        {more && (
          <Typography variant="caption" component="p" sx={{ px: CARD_PX, pb: 1, color: "text.secondary" }}>
            {more}
          </Typography>
        )}
      </Box>
    );
  };

  return (
    <OverviewSection
      title={
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
          <RinMark size={22} />
          {RIN_NAME}
        </Box>
      }
      action={
        <CardAction component={RouterLink} to={assistantPath(workspace, project)}>
          Ask {RIN_NAME}
        </CardAction>
      }
    >
      {content()}
      <LatestSummary workspace={workspace} project={project} />
      <WhyPanel insight={why} onClose={() => setWhy(null)} />
    </OverviewSection>
  );
};

export default AssistantCard;
