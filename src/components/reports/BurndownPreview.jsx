import { Box, Skeleton, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { getBurndown } from "../../api/burndownApi";
import { useAsync } from "../../hooks/useAsync";
import { LOADING_DELAY_SX } from "../../theme/motion";
import { chartRows, loadOptions } from "../../utils/burndown";
import { useReloadOnFocus } from "./useReloadOnFocus";
import { useStartedSprints } from "./useStartedSprints";

const HEIGHT = 120;

const Message = ({ children }) => (
  <Box sx={{ height: HEIGHT, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
    <Typography variant="body2" color="text.secondary">{children}</Typography>
  </Box>
);

// the shape of the default sprint's burndown, with the options the full report will open with.
// it sits inside the card's link, so it has nothing to focus, press or hover
const BurndownPreview = ({ projectId }) => {
  const { palette } = useTheme();
  const sprints = useStartedSprints(projectId);
  const sprintId = sprints.data?.[0]?.id ?? null;
  const burndown = useAsync((signal) => getBurndown(sprintId, loadOptions(), signal), [sprintId], {
    enabled: sprintId !== null,
  });
  useReloadOnFocus(sprints.reload, burndown.reload);

  if (sprints.data && sprintId === null) return <Message>No sprint has started yet.</Message>;
  if (sprints.error || burndown.error) return <Message>Preview unavailable</Message>;
  if (!burndown.data) return <Skeleton variant="rounded" height={HEIGHT} sx={LOADING_DELAY_SX} />;
  if (!burndown.data.hasDailyData) return <Message>No daily data for this sprint</Message>;

  return (
    <Box aria-hidden="true" sx={{ height: HEIGHT, minWidth: 0, pointerEvents: "none" }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartRows(burndown.data)} accessibilityLayer={false} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
          <Line dataKey="ideal" stroke={palette.text.secondary} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
          {/* connected, so data that starts mid-sprint still draws a shape */}
          <Line dataKey="actual" stroke={palette.primary.main} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
};

export default BurndownPreview;
