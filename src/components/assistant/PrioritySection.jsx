import { Box, FormControlLabel, Switch } from "@mui/material";
import SectionCard from "../general/SectionCard";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import PriorityRow from "./PriorityRow";

// The Assistant page's Priorities (PMP-197): the tasks whose facts justify a higher priority, in the backend's suggested
// order, or every open task with its score when "Show all tasks" is on. `priorities` comes from usePriorities;
// `renderAction(row)` gives a suggestion its Dismiss / Undo button, `renderApplies(row)` its Apply buttons
const PrioritySection = ({ title, empty, priorities, workspace, project, px, onWhy, renderAction, renderApplies, skipApplyable }) => {
  const { data, error, reload, showAll, setShowAll, setPage } = priorities;
  const rows = data?.content ?? [];

  return (
    <SectionCard
      title={title}
      count={data ? data.totalElements : undefined}
      toolbar={
        <FormControlLabel
          control={<Switch size="small" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />}
          label="Show all tasks"
          sx={{ mr: 0 }}
        />
      }
    >
      <LoadState
        loading={!data && !error}
        error={error}
        onRetry={reload}
        isEmpty={rows.length === 0}
        emptyMessage={showAll ? "No open tasks to score." : empty}
        rows={2}
        avatar={false}
      >
        <Box component="ul" aria-label={title} sx={{ m: 0, p: 0 }}>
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
              skipApplyable={skipApplyable}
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
    </SectionCard>
  );
};

export default PrioritySection;
