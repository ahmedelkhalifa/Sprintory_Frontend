import { useState } from "react";
import { Box, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import TimeReportEntry from "./TimeReportEntry";
import { useOwnEntryActions } from "./useOwnEntryActions";
import { getTaskTimeReport } from "../../api/timeEntriesApi";
import { useAuth } from "../../context/AuthContext";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { useTimeLogged } from "../../hooks/useTimeLogged";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { formatMinutes } from "../../utils/format";
import { TIME_REPORT_PAGE_SIZE, isOwnEntry, lastPageIfPast } from "../../utils/timeReport";
import { reveal } from "../../theme/motion";

// A task's "All entries" (PMP-50), for TIME_VIEW_ALL: every entry of the task and its subtasks, newest work day first,
// 50 to a page, with the total and a total per person. The totals come from the backend and cover every page, and the
// total is the same one the Time tracking panel shows. Read-only, except the caller's own entries (`canLog` = the
// panel's summary: LOG_TIME, a writable project) which get the PMP-49 edit and delete. Other people's never do.
// The developer's own view and the viewers' have no entry in the panel, and the backend answers 403 anyway.
const TaskAllEntries = ({ task, canLog, onChanged }) => {
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const state = useAsync((signal) => getTaskTimeReport(task.id, { page, size: TIME_REPORT_PAGE_SIZE }, signal), [task.id, page], {
    fallback: "Couldn't load the time entries. Please try again.",
    messages: TIME_ERROR_MESSAGES,
  });
  // a task's entries changed (here or elsewhere): load again
  useTimeLogged(task.id, state.reload);
  const report = useKeptData(state, task.id);

  // the page we were on ran out (entries were deleted): the last one that exists
  const last = lastPageIfPast(state.data, page);
  if (last !== null) setPage(last);

  const afterChange = () => {
    state.reload();
    onChanged?.();
  };
  const own = useOwnEntryActions(afterChange);
  const actions = canLog ? { onEdit: own.edit, onDelete: own.remove } : null;

  if (!report) return <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} />;

  const { content, totalElements, totalPages, size } = report.entries;

  return (
      <Box sx={{ ...reveal(0), opacity: state.loading ? 0.6 : 1 }}>
        <Typography variant="body2">
          {formatMinutes(report.totalMinutes)} by everyone
        </Typography>
        {report.byUser.length > 0 && (
            <Box component="ul" aria-label="Time per person" sx={{ listStyle: "none", m: 0, mt: 0.5, p: 0 }}>
              {report.byUser.map(({ user: person, totalMinutes }) => (
                  <Typography key={person.id} component="li" variant="body2" color="text.secondary" sx={{ display: "flex", gap: 1 }}>
                    <Box component="span" sx={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                      {person.name}
                    </Box>
                    <Box component="span">{formatMinutes(totalMinutes)}</Box>
                  </Typography>
              ))}
            </Box>
        )}

        {totalElements === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              No time logged on this task yet.
            </Typography>
        ) : (
            <Box sx={{ mt: 1.5 }}>
              {content.map((entry) => (
                  <TimeReportEntry
                      key={entry.id}
                      entry={entry}
                      showUser
                      showTask
                      dense
                      actions={isOwnEntry(entry, user?.id) ? actions : null}
                  />
              ))}
              {/* the pager's own padding is for full-width lists; here the panel already has its own */}
              <Box sx={{ mx: { xs: -2, sm: -1 }, mb: -1.5 }}>
                <Pager
                    page={page}
                    size={size}
                    total={totalElements}
                    totalPages={totalPages}
                    shown={content.length}
                    noun="entry"
                    nounPlural="entries"
                    onPageChange={setPage}
                />
              </Box>
            </Box>
        )}
        {own.dialogs}
      </Box>
  );
};

export default TaskAllEntries;