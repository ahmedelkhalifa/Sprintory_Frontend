import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  Drawer,
  IconButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ViewSidebarOutlinedIcon from "@mui/icons-material/ViewSidebarOutlined";
import WebAssetOutlinedIcon from "@mui/icons-material/WebAssetOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import TaskRiskProvider from "../assistant/TaskRiskProvider";
import TaskView from "./TaskView";
import SubtaskView from "./subtasks/SubtaskView";
import { getTask } from "../../api/tasksApi";
import { useAsync } from "../../hooks/useAsync";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { TASK_ERROR_MESSAGES, TASK_TYPES } from "../../constants/tasks";
import { taskPath } from "../../utils/task";

const VIEWS = [
  { value: "sidebar", label: "Sidebar", Icon: ViewSidebarOutlinedIcon },
  { value: "center", label: "Center", Icon: WebAssetOutlinedIcon },
];

// the Board's "Switch view" button: Sidebar or Center
const ViewSwitch = ({ view, onChange }) => {
  const [anchor, setAnchor] = useState(null);
  const current = VIEWS.find((option) => option.value === view) ?? VIEWS[0];
  return (
    <>
      <Tooltip title="Switch view">
        <IconButton size="small" aria-label="Switch view" onClick={(e) => setAnchor(e.currentTarget)}>
          <current.Icon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <ListSubheader sx={{ lineHeight: "32px" }}>Switch view</ListSubheader>
        {VIEWS.map((option) => (
          <MenuItem
            key={option.value}
            selected={option.value === view}
            onClick={() => {
              setAnchor(null);
              if (option.value !== view) onChange(option.value);
            }}
          >
            <ListItemIcon>
              <option.Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{option.label}</ListItemText>
            {option.value === view && <CheckIcon fontSize="small" sx={{ ml: 2 }} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

// One task of the Board or the Backlog in a window: the Board's center window (`view` "center", with OK and Delete
// at the bottom) or the side panel ("sidebar"), both the task page's own view (TaskView / SubtaskView), where every
// field saves at once, so closing or switching never loses anything. A subtask clicked inside opens in the window, with a link back to its parent. "Open full page" opens
// the task's page in a new browser tab. `onViewChange` (the Board) shows the Sidebar / Center switch; without it
// (the Backlog) it's always the sidebar. `taskId` null = closed; `onChanged(saved?)` after any change.
// Both containers stay rendered, so each one opens and closes with its own animation.
const TaskPanel = ({ taskId, view = "sidebar", onViewChange, onClose, onChanged, project, columns, members, labels, canEdit }) => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const { workspace } = useWorkspaceAccess();
  // the task in the window: the one opened, or a subtask / its parent opened inside it. Kept while closing.
  const [opened, setOpened] = useState({ from: taskId, id: taskId });
  if (taskId !== opened.from) setOpened({ from: taskId, id: taskId ?? opened.id });
  const currentId = opened.id;

  const state = useAsync(
    async (signal) => {
      const task = await getTask(project.id, currentId, signal);
      const parent = task.parentTaskId == null ? null : await getTask(project.id, task.parentTaskId, signal);
      return { task, parent };
    },
    [project.id, currentId],
    { enabled: currentId != null, fallback: "Couldn't load the task. Please try again.", messages: TASK_ERROR_MESSAGES },
  );

  const openTask = (id) => setOpened((prev) => ({ ...prev, id }));
  // the window's copy is loaded again too, so switching the view shows the change
  const changed = (saved) => {
    state.reload();
    onChanged?.(saved);
  };

  const task = state.data?.task;
  const type = TASK_TYPES[task?.type];

  const header = (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: { xs: 2, sm: 3 }, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
      {task?.parentTaskId != null ? (
        <AccountTreeOutlinedIcon fontSize="small" sx={{ color: "info.main" }} />
      ) : (
        type && <type.Icon fontSize="small" sx={{ color: type.tone }} />
      )}
      <Typography sx={{ fontWeight: 600, flexGrow: 1, minWidth: 0 }} noWrap>
        {task ? task.key : "Task"}
      </Typography>
      {onViewChange && <ViewSwitch view={view} onChange={onViewChange} />}
      {/* a new browser tab, so the board stays as it is; only the icon on phones */}
      <Button
        component="a"
        href={currentId != null ? taskPath(workspace, project, currentId) : undefined}
        target="_blank"
        rel="noopener noreferrer"
        size="small"
        aria-label="Open full page"
        endIcon={<OpenInNewIcon fontSize="small" />}
        sx={{ minWidth: 0, flexShrink: 0, "& .MuiButton-endIcon": { ml: { xs: 0, sm: 1 } } }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          Open full page
        </Box>
      </Button>
      <IconButton onClick={onClose} aria-label="Close" size="small">
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );

  const body = (layout) => {
    if (state.data) {
      const key = `${layout}-${state.data.task.id}`;
      const shared = {
        workspace,
        project,
        initialTask: state.data.task,
        columns,
        members,
        canEdit,
        layout,
        onChanged: changed,
        onOpenTask: openTask,
        onClose,
      };
      return state.data.parent ? (
        <SubtaskView key={key} {...shared} parent={state.data.parent} />
      ) : (
        <TaskView
          key={key}
          {...shared}
          labels={labels}
          onDeleted={() => {
            onChanged?.();
            onClose();
          }}
        />
      );
    }
    if (state.error) {
      return (
        <Box sx={{ p: 3 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={state.reload}>
                Try again
              </Button>
            }
          >
            {state.error}
          </Alert>
        </Box>
      );
    }
    return (
      <Stack spacing={2} sx={{ p: 3 }}>
        <Skeleton height={56} />
        <Skeleton variant="rounded" height={120} />
        <Skeleton variant="rounded" height={160} />
      </Stack>
    );
  };

  const open = taskId != null;
  const center = view === "center";

  return (
    <TaskRiskProvider project={project}>
      <Drawer
        anchor="right"
        open={open && !center}
        onClose={onClose}
        slotProps={{ paper: { sx: { width: { xs: "100%", sm: 560 }, display: "flex", flexDirection: "column" } } }}
      >
        {currentId != null && (
          <>
            {header}
            <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>{body("sidebar")}</Box>
          </>
        )}
      </Drawer>

      <Dialog
        open={open && center}
        onClose={onClose}
        maxWidth={false}
        fullScreen={phone}
        aria-label={task ? `${task.key} ${task.title}` : "Task"}
        slotProps={{
          paper: {
            sx: phone
              ? { display: "flex", flexDirection: "column" }
              : { width: 1200, maxWidth: "calc(100% - 64px)", height: "calc(100% - 64px)", display: "flex", flexDirection: "column" },
          },
        }}
      >
        {currentId != null && (
          <>
            {header}
            {body("center")}
          </>
        )}
      </Dialog>
    </TaskRiskProvider>
  );
};

export default TaskPanel;
