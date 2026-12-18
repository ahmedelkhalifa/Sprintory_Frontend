import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, IconButton, Link, Popover, TextField, Tooltip, Typography } from "@mui/material";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import AssigneeFace from "../AssigneeFace";
import AssigneePicker from "../AssigneePicker";
import TaskDeleteAction from "../TaskDeleteAction";
import { columnOptions } from "../columnOptions";
import { updateSubtask } from "../../../api/tasksApi";
import { useSubmit } from "../../../hooks/useSubmit";
import { TASK_ERROR_MESSAGES, TASK_STAGES } from "../../../constants/tasks";
import { memberLabel } from "../../../utils/people";
import StatusIcon from "../StatusIcon";
import WontDoMark from "../WontDoMark";
import { findAssignees, formatMinutes, statusFill, subtaskChanges, subtaskValues, taskPath, taskStage } from "../../../utils/task";

// One subtask in its parent's list, like a Jira child issue: key and title link to the subtask's own page; status and
// assignee change right here; then its time and "⋯" → Delete. Read-only without `canEdit`.
// `people` name the assignee (`onPersonPicked` adds someone picked from beyond the loaded members);
// `onChanged()` runs after a save or delete, so the list and the parent's progress reload.
// `onOpen(id)` (the board's windows): key and title open the subtask inside the window instead of its page.
const SubtaskRow = ({ workspace, project, parentId, subtask, columns, people, canEdit, onPersonPicked, onChanged, onOpen }) => {
  const [picker, setPicker] = useState(null);
  const [draft, setDraft] = useState([]);
  const save = useSubmit(TASK_ERROR_MESSAGES);
  const locked = !canEdit || save.submitting;
  const path = taskPath(workspace, project, subtask.id);
  const assignees = findAssignees(subtask, people);
  const stage = TASK_STAGES[taskStage(subtask.statusId, columns)];
  const column = columns.find((c) => c.id === subtask.statusId);
  const time = formatMinutes(subtask.estimateMinutes);
  // a link to the page, or a button that opens it in the window
  const linkProps = onOpen
    ? { component: "button", type: "button", onClick: () => onOpen(subtask.id) }
    : { component: RouterLink, to: path };

  const saveField = async (patch) => {
    const changes = subtaskChanges(subtask, { ...subtaskValues(subtask), ...patch });
    if (Object.keys(changes).length === 0) return;
    const { ok } = await save.run(() => updateSubtask(project.id, parentId, subtask.id, changes));
    if (ok) onChanged();
  };

  const pickAssignee = () => {
    setPicker(null);
    draft.filter((member) => !people.some((p) => p.userId === member.userId)).forEach(onPersonPicked);
    saveField({ assigneeIds: draft.map((member) => member.userId) });
  };

  return (
    <Box sx={{ px: 1.5, py: 1 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, flexWrap: { xs: "wrap", sm: "nowrap" } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flex: 1, minWidth: { xs: "100%", sm: 0 } }}>
          <AccountTreeOutlinedIcon sx={{ fontSize: 16, color: "info.main", flexShrink: 0 }} aria-hidden />
          <Link
            {...linkProps}
            underline="hover"
            color="text.secondary"
            sx={{ fontSize: 13, fontWeight: 600, flexShrink: 0 }}
          >
            {subtask.key}
          </Link>
          <Link
            {...linkProps}
            underline="hover"
            color="text.primary"
            noWrap
            sx={{
              fontSize: 14,
              minWidth: 0,
              // done ones fade back, like Jira
              ...(stage.value === "DONE" && { color: "text.secondary", textDecoration: "line-through" }),
            }}
          >
            {subtask.title}
          </Link>
        </Box>

        {/* on phones this goes to a second line, kept to the right like on wide screens */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, ml: { xs: "auto", sm: 0 } }}>
          {time && (
            <Tooltip title="Time estimate">
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                {time}
              </Typography>
            </Tooltip>
          )}

          <Tooltip title={assignees.map(memberLabel).join(", ") || "Unassigned"}>
            <span>
              <IconButton
                size="small"
                aria-label={`Assignees of ${subtask.key}`}
                disabled={locked}
                onClick={(e) => { setDraft(assignees); setPicker(e.currentTarget); }}
                sx={{ p: 0.25, "&.Mui-disabled": { opacity: 1 } }}
              >
                <AssigneeFace assignees={assignees} />
              </IconButton>
            </span>
          </Tooltip>

          {canEdit ? (
            <TextField
              select
              size="small"
              value={subtask.statusId}
              disabled={locked}
              onChange={(e) => saveField({ statusId: e.target.value })}
              sx={{ width: 150, "& .MuiSelect-select": { py: 0.5, fontSize: 13 } }}
              slotProps={{ htmlInput: { "aria-label": `Status of ${subtask.key}` } }}
            >
              {columnOptions(columns)}
            </TextField>
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, width: 150, fontSize: 13 }}>
              <StatusIcon fill={statusFill(subtask.statusId, columns)} tone={stage.tone} />
              <Typography variant="body2" noWrap sx={{ fontSize: 13 }}>
                {column?.name ?? subtask.statusName}
              </Typography>
            </Box>
          )}

          <WontDoMark task={subtask} />

          {canEdit && (
            <TaskDeleteAction
              projectId={project.id}
              // a list item may leave out its parent; the window should still say "subtask"
              task={{ ...subtask, parentTaskId: subtask.parentTaskId ?? parentId }}
              small
              onDeleted={onChanged}
            />
          )}
        </Box>
      </Box>

      {save.error && (
        <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5, ml: 3 }}>
          {save.error}
        </Typography>
      )}

      <Popover
        open={Boolean(picker)}
        anchorEl={picker}
        onClose={() => setPicker(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { p: 1.5, width: 280 } } }}
      >
        <AssigneePicker
          id={`subtask-${subtask.id}-assignee`}
          multiple
          projectId={project.id}
          value={draft}
          onChange={setDraft}
        />
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1 }}>
          <Button onClick={() => setPicker(null)}>Cancel</Button><Button variant="contained" onClick={pickAssignee}>Apply</Button>
        </Box>
      </Popover>
    </Box>
  );
};

export default SubtaskRow;
