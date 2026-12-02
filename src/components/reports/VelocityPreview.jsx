import { Box, Skeleton, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Bar, BarChart, ReferenceLine, ResponsiveContainer, YAxis } from "recharts";
import { getVelocity } from "../../api/velocityApi";
import { useAsync } from "../../hooks/useAsync";
import { LOADING_DELAY_SX } from "../../theme/motion";
import { EMPTY_VELOCITY_TEXT, VELOCITY_LIMIT, hasVelocity, velocityAxisMax, velocityRows } from "../../utils/velocity";
import { useReloadOnFocus } from "./useReloadOnFocus";

const HEIGHT = 120;

const Message = ({ children }) => (
  <Box sx={{ height: HEIGHT, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
    <Typography variant="body2" color="text.secondary">{children}</Typography>
  </Box>
);

// the Velocity card's preview: the same bars and average line as the full report, without axes, labels or a tooltip.
// it sits inside the card's link, so it has nothing to focus, press or hover
const VelocityPreview = ({ projectId }) => {
  const { palette } = useTheme();
  const velocity = useAsync((signal) => getVelocity(projectId, { limit: VELOCITY_LIMIT }, signal), [projectId]);
  useReloadOnFocus(velocity.reload);

  const data = velocity.data;
  if (velocity.error && !data) return <Message>Preview unavailable</Message>;
  if (!data) return <Skeleton variant="rounded" height={HEIGHT} sx={LOADING_DELAY_SX} />;
  if (!hasVelocity(data)) return <Message>{EMPTY_VELOCITY_TEXT}</Message>;

  const rows = velocityRows(data);
  const average = data.averageVelocity;

  return (
    <Box aria-hidden="true" sx={{ height: HEIGHT, minWidth: 0, pointerEvents: "none" }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} accessibilityLayer={false} margin={{ top: 4, right: 4, bottom: 4, left: 4 }} barGap={2} barCategoryGap="24%">
          <YAxis hide domain={[0, velocityAxisMax(rows, average)]} />
          <Bar dataKey="committed" fill={palette.text.disabled} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="completed" fill={palette.primary.main} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          {average != null && <ReferenceLine y={average} stroke={palette.warning.main} strokeWidth={1.5} strokeDasharray="4 3" />}
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
};

export default VelocityPreview;
