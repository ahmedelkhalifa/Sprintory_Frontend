import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Typography } from "@mui/material";
import OverviewSection, { CardAction } from "../projects/overview/OverviewSection";
import OverviewEmpty from "../projects/overview/OverviewEmpty";
import { CARD_PX } from "../projects/overview/cardLayout";
import LoadState from "../general/LoadState";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import InsightRow from "./InsightRow";
import WhyPanel from "./WhyPanel";
import { listInsights } from "../../api/insightsApi";
import { useAsync } from "../../hooks/useAsync";
import { reveal } from "../../theme/motion";
import { assistantPath, closedProjectText, moreInsightsText, topInsights } from "../../utils/insight";

// The Overview's "Assistant" section (PMP-194): the first three insights the caller hasn't dismissed, in the server's
// order, each with its "Why?", and the way to the Assistant page (which is in no menu). A failed load is an error with
// Try again, never "No issues found."; a completed or archived project says why there is nothing. Not real-time: it loads
// with the Overview and again when the window regains focus, like the Status above it.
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
      title="Assistant"
      action={
        <CardAction component={RouterLink} to={assistantPath(workspace, project)}>
          Open Assistant
        </CardAction>
      }
    >
      {content()}
      <WhyPanel insight={why} onClose={() => setWhy(null)} />
    </OverviewSection>
  );
};

export default AssistantCard;
