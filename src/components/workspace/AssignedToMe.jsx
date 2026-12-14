import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Link, Tooltip, Typography } from "@mui/material";
import HomeSection from "./HomeSection";
import LoadState from "../general/LoadState";
import StatusIcon from "../tasks/StatusIcon";
import BlockedMark from "../tasks/dependencies/BlockedMark";
import { TASK_PRIORITIES, TASK_STAGES, TASK_TYPES } from "../../constants/tasks";
import { taskPath } from "../../utils/task";
import { daysToDue, dueText, firstOfGroups, workGroups } from "../../utils/myWork";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { LIST_SX, ROW_LINK_SX, ROW_SX } from "./homeLayout";

// the list starts short, but never to hide just one or two
const SHOWN_AT_FIRST = 8;
const FOLD_FROM = SHOWN_AT_FIRST + 3;

// The Backlog's row for tasks of several projects: the project and the due day instead of the person and the points.
// A narrow one (a phone) gives each task two lines: the title, then key, status and due day.
const MEDIUM = "@container (min-width: 560px)";
const WIDE = "@container (min-width: 720px)";
const rowSx = {
  ...ROW_SX,
  display: "grid",
  alignItems: "center",
  columnGap: 1.5,
  rowGap: 0.5,
  py: 1.25,
  gridTemplateColumns: "20px auto minmax(0, 1fr) auto 20px",
  gridTemplateAreas: "'type title title title priority' '. key status due due'",
  [MEDIUM]: {
    minHeight: 44,
    py: 0,
    gridTemplateColumns: "20px 60px minmax(0, 1fr) 116px 84px 20px",
    gridTemplateAreas: "'type key title status due priority'",
  },
  [WIDE]: {
    gridTemplateColumns: "20px 60px minmax(0, 1fr) minmax(112px, 0.36fr) minmax(112px, 0.4fr) 84px 20px",
    gridTemplateAreas: "'type key title status project due priority'",
  },
};
const area = (name) => ({ gridArea: name, minWidth: 0 });

// a colored icon whose meaning is in its tooltip; above the row's link, so the tooltip opens
const Mark = ({ info, label }) => (
  <Tooltip title={label}>
    <info.Icon fontSize="small" aria-label={label} sx={{ color: info.tone, display: "block", position: "relative", zIndex: 1 }} />
  </Tooltip>
);

const WorkRow = ({ item, workspace }) => {
  const { task, project, stage, fill } = item;
  const type = TASK_TYPES[task.type] ?? TASK_TYPES.TASK;
  const priority = TASK_PRIORITIES[task.priority] ?? TASK_PRIORITIES.MEDIUM;
  const late = daysToDue(task.dueDate) < 0;

  return (
    <Box component="li" sx={rowSx}>
      <Box sx={area("type")}>
        <Mark info={type} label={type.label} />
      </Box>
      <Typography variant="body2" noWrap sx={{ ...area("key"), color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
        {task.key}
      </Typography>
      <Box sx={{ ...area("title"), display: "flex", alignItems: "center", gap: 1 }}>
        <Link
          component={RouterLink}
          to={taskPath(workspace, project, task.id)}
          underline="none"
          variant="body1"
          noWrap
          sx={{ ...ROW_LINK_SX, fontWeight: 500 }}
        >
          {task.title}
        </Link>
        <Box sx={{ display: "flex", position: "relative", zIndex: 1 }}>
          <BlockedMark task={task} size={16} />
        </Box>
      </Box>
      <Box sx={{ ...area("status"), display: "flex", alignItems: "center", gap: 1 }}>
        <StatusIcon fill={fill} tone={TASK_STAGES[stage]?.tone} />
        <Typography variant="body2" noWrap>
          {task.statusName}
        </Typography>
      </Box>
      <Typography variant="body2" noWrap sx={{ ...area("project"), color: "text.secondary", display: "none", [WIDE]: { display: "block" } }}>
        {project.name}
      </Typography>
      <Typography
        variant="body2"
        noWrap
        sx={{ ...area("due"), color: late ? "warning.main" : "text.secondary", fontWeight: late ? 500 : 400, fontVariantNumeric: "tabular-nums" }}
      >
        {dueText(task.dueDate)}
      </Typography>
      <Box sx={area("priority")}>
        <Mark info={priority} label={`${priority.label} priority`} />
      </Box>
    </Box>
  );
};

// the caller's open tasks across the workspace's active projects (from useMyWork): what's late or due soon first, then
// what's in progress, then the rest (workGroups)
const AssignedToMe = ({ items = [], loading, error, onRetry, sx }) => {
  const { workspace } = useWorkspaceAccess();
  const [showAll, setShowAll] = useState(false);
  const folds = items.length >= FOLD_FROM;
  const groups = workGroups(items);
  const shown = folds && !showAll ? firstOfGroups(groups, SHOWN_AT_FIRST) : groups;

  return (
    <HomeSection id="assigned-to-me" title="Assigned to me" sx={sx}>
      <LoadState loading={loading} error={error} onRetry={onRetry} rows={4} px={0} avatar={false}>
        {items.length === 0 ? (
          <Typography variant="body1" sx={{ py: 2, color: "text.secondary" }}>
            Tasks you&apos;re assigned in this workspace&apos;s projects show up here.
          </Typography>
        ) : (
          shown.map((group) => (
            <Box key={group.id} sx={{ "& + &": { mt: 2 } }}>
              <Typography
                id={`work-${group.id}`}
                variant="caption"
                component="h3"
                sx={{ py: 1, color: "text.secondary", fontWeight: 600, borderBottom: 1, borderColor: "divider" }}
              >
                {group.label}
              </Typography>
              <Box component="ul" aria-labelledby={`work-${group.id}`} sx={LIST_SX}>
                {group.items.map((item) => (
                  <WorkRow key={item.task.id} item={item} workspace={workspace} />
                ))}
              </Box>
            </Box>
          ))
        )}
        {folds && (
          <Button size="small" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)} sx={{ mt: 1, ml: -1 }}>
            {showAll ? "Show fewer" : `Show all ${items.length} tasks`}
          </Button>
        )}
      </LoadState>
    </HomeSection>
  );
};

export default AssignedToMe;
