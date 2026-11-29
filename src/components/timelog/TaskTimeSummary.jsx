import { useState } from "react";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LogTimeDialog from "./LogTimeDialog";
import { getTimeSummary } from "../../api/timeEntriesApi";
import { useAsync } from "../../hooks/useAsync";
import { useLatched } from "../../hooks/useLatched";
import { useTimeLogged } from "../../hooks/useTimeLogged";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { timeTotals } from "../../utils/timeLog";

// The task drawer's short version of the Time tracking panel: the logged total and Log time (the Board's cards are
// drag handles with no menu, so this is the Board's way in). The own entries are on the task's full page.
// `id` goes on the wrapper, not the button: a <label> pointing at a button would rename it ("Time tracking" instead of
// "Log time") for screen readers.
const TaskTimeSummary = ({ id, task }) => {
  const state = useAsync((signal) => getTimeSummary(task.id, signal), [task.id], {
    fallback: "Couldn't load the logged time.",
    messages: TIME_ERROR_MESSAGES,
  });
  useTimeLogged(task.id, state.reload);
  const [logging, setLogging] = useState(false);
  const shownLogging = useLatched(logging || null);

  const summary = state.data;
  const totals = timeTotals(summary);

  return (
    <Box id={id} sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 32 }}>
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        {summary ? (
          <>
            <Typography variant="body2">
              <Box component="span" sx={{ fontWeight: 600 }}>
                {totals.total}
              </Box>{" "}
              logged
            </Typography>
            {totals.breakdown && (
              <Typography variant="caption" color="text.secondary">
                {totals.breakdown}
              </Typography>
            )}
          </>
        ) : state.error ? (
          <Typography variant="body2" color="text.secondary">
            {state.error}
          </Typography>
        ) : (
          <Skeleton width={120} />
        )}
      </Box>
      {summary?.canLog && (
        <Button size="small" startIcon={<AddIcon />} onClick={() => setLogging(true)}>
          Log time
        </Button>
      )}
      {shownLogging && (
        <LogTimeDialog open={logging} task={task} onClose={() => setLogging(false)} onSaved={() => setLogging(false)} />
      )}
    </Box>
  );
};

export default TaskTimeSummary;
