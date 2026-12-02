import { useState } from "react";
import { Box, Skeleton, Typography } from "@mui/material";
import { getProjectTimeReport } from "../../api/timeEntriesApi";
import { useAsync } from "../../hooks/useAsync";
import { LOADING_DELAY_SX } from "../../theme/motion";
import { formatMinutes } from "../../utils/format";
import { DEFAULT_RANGE_DAYS, defaultTimeRange, entryCountLabel, isEmptyReport, timeReportParams } from "../../utils/timeReport";
import { useReloadOnFocus } from "./useReloadOnFocus";

const HEIGHT = 120;

const Message = ({ children }) => (
  <Box sx={{ height: HEIGHT, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
    <Typography variant="body2" color="text.secondary">{children}</Typography>
  </Box>
);

// the Time card's preview: what the full report opens with, the last 14 days' total (a manager's is everyone's, anyone
// else's their own, which is what the backend answers). One entry is asked for, only the totals are used.
// it sits inside the card's link, so it has nothing to focus, press or hover
const TimePreview = ({ projectId }) => {
  const [range] = useState(() => defaultTimeRange());
  const state = useAsync((signal) => getProjectTimeReport(projectId, timeReportParams({ ...range, size: 1 }), signal), [projectId, range]);
  useReloadOnFocus(state.reload);

  const report = state.data;
  if (state.error && !report) return <Message>Preview unavailable</Message>;
  if (!report) return <Skeleton variant="rounded" height={HEIGHT} sx={LOADING_DELAY_SX} />;
  if (isEmptyReport(report)) return <Message>No time logged in the last {DEFAULT_RANGE_DAYS} days.</Message>;

  return (
    <Box sx={{ height: HEIGHT, display: "flex", flexDirection: "column", justifyContent: "center" }}>
      <Typography variant="h4" component="p" sx={{ fontWeight: 700 }}>
        {formatMinutes(report.totalMinutes)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        logged in the last {DEFAULT_RANGE_DAYS} days · {entryCountLabel(report.entries.totalElements)}
      </Typography>
    </Box>
  );
};

export default TimePreview;
