import { Box, FormControlLabel, Switch } from "@mui/material";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import PriorityRow from "./PriorityRow";

// "Show all tasks", under the tabs while Priorities is open
export const ShowAllTasks = ({ priorities }) => (
  <FormControlLabel
    control={<Switch size="small" checked={priorities.showAll} onChange={(e) => priorities.setShowAll(e.target.checked)} />}
    label="Show all tasks"
    slotProps={{ typography: { variant: "body2", sx: { color: "text.secondary" } } }}
    sx={{ mr: 0, flexShrink: 0 }}
  />
);

// Rin's page's Priorities (PMP-197), the first tab of Needs attention (NeedsAttention): the tasks whose facts justify a higher priority,
// in the backend's suggested order, or every open task with its score when "Show all tasks" is on. `priorities` comes
// from usePriorities; `renderAction(row)` gives a suggestion its Dismiss / Undo button, `renderApplies(row)` its Apply
// buttons
const PrioritySection = ({ label, empty, priorities, workspace, project, px, onWhy, renderAction, renderApplies }) => {
  const { data, error, reload, showAll, setPage } = priorities;
  const rows = data?.content ?? [];

  return (
    <Box sx={{ pt: 1 }}>
      <LoadState
        loading={!data && !error}
        error={error}
        onRetry={reload}
        isEmpty={rows.length === 0}
        emptyMessage={showAll ? "No open tasks to score." : empty}
        rows={2}
        avatar={false}
      >
        <Box component="ul" aria-label={label} sx={{ m: 0, p: 0 }}>
          {rows.map((row, index) => (
            <PriorityRow
              key={row.taskId}
              row={row}
              workspace={workspace}
              project={project}
              px={px}
              divider={index < rows.length - 1}
              onWhy={onWhy}
              action={row.insightKey && renderAction(row)}
              applies={renderApplies ? renderApplies(row) : []}
            />
          ))}
        </Box>
        {data?.totalPages > 1 && (
          <Pager
            page={data.page}
            size={data.size}
            total={data.totalElements}
            totalPages={data.totalPages}
            shown={rows.length}
            noun={showAll ? "task" : "suggestion"}
            onPageChange={setPage}
            sx={{ px }}
          />
        )}
      </LoadState>
    </Box>
  );
};

export default PrioritySection;
