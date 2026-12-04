import { useEffect } from "react";
import { Box, Button, Paper, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LoadState from "../general/LoadState";
import AllocationItem from "./AllocationItem";
import { useAllocationActions } from "./useAllocationActions";
import { ALLOCATIONS_CHANGED, listAllocations, listTaskAllocations } from "../../api/allocationsApi";
import { useAsync } from "../../hooks/useAsync";
import { useTasksChanged } from "../../hooks/useTasksChanged";
import { ALLOCATION_ERROR_MESSAGES } from "../../utils/allocation";
import { localIsoDate } from "../../utils/timeLog";

// A task's "Allocations" section (R20, PMP-52, §7.4): who is planned on this task, with what share and when.
// Top-level tasks only (TaskView, never a subtask's page), and only for people who can see allocations; `scope: "OWN"`
// lists only the caller's. Allocate / Edit / Delete follow the response's `canManage`; Allocate suggests the task's
// start and due dates when it has both. The person list comes from the project's allocations (members who can be
// allocated), loaded only for people who may allocate.
const TaskAllocations = ({ workspace, project, task }) => {
  const state = useAsync((signal) => listTaskAllocations(task.id, signal), [task.id], {
    fallback: "Couldn't load the allocations. Please try again.",
    messages: ALLOCATION_ERROR_MESSAGES,
  });
  const canManage = Boolean(state.data?.canManage);
  const people = useAsync((signal) => listAllocations(project.id, signal), [project.id], { enabled: canManage });
  const actions = useAllocationActions({
    projectId: project.id,
    people: people.data?.people ?? [],
    task,
    onChanged: state.reload,
  });

  // an allocation changed elsewhere (the Allocations page in another tab of the window), or the task came back
  const { reload } = state;
  useEffect(() => {
    const onChange = (event) => {
      if (event.detail?.projectId === project.id) reload();
    };
    window.addEventListener(ALLOCATIONS_CHANGED, onChange);
    return () => window.removeEventListener(ALLOCATIONS_CHANGED, onChange);
  }, [project.id, reload]);
  useTasksChanged(project.id, () => reload());

  const allocations = state.data?.allocations ?? [];
  const own = state.data?.scope === "OWN";
  // past ones greyed out against the user's own day (the task response has no server date)
  const today = localIsoDate();

  return (
    <Box sx={{ mt: 4 }} component="section" aria-label={own ? "My allocations" : "Allocations"}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Typography sx={{ fontWeight: 600, flexGrow: 1 }}>
          {own ? "My allocations" : "Allocations"}
          {state.data && (
            <Box component="span" sx={{ ml: 0.75, color: "text.secondary", fontWeight: 500 }}>
              {allocations.length}
            </Box>
          )}
        </Typography>
        {canManage && (
          <Button size="small" startIcon={<AddIcon />} onClick={() => actions.allocate()} disabled={!people.data}>
            Allocate
          </Button>
        )}
      </Box>
      {!state.data ? (
        <Paper elevation={0} sx={{ mt: 1, border: 1, borderColor: "divider", borderRadius: 2 }}>
          <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={2} />
        </Paper>
      ) : allocations.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {own ? "You aren't allocated to this task." : "No one is allocated to this task."}
        </Typography>
      ) : (
        <Paper elevation={0} sx={{ mt: 1, px: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
          {allocations.map((allocation, index) => (
            <Box key={allocation.id} sx={{ borderTop: index > 0 ? 1 : 0, borderColor: "divider" }}>
              <AllocationItem
                workspace={workspace}
                project={project}
                allocation={allocation}
                today={today}
                canManage={canManage}
                showPerson
                onEdit={actions.edit}
                onRemove={actions.remove}
              />
            </Box>
          ))}
        </Paper>
      )}
      {actions.elements}
    </Box>
  );
};

export default TaskAllocations;
