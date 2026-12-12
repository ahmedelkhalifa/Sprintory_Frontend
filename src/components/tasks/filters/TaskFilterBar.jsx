import { Alert, Box, Button, LinearProgress, Typography } from "@mui/material";
import FilterAltOffOutlinedIcon from "@mui/icons-material/FilterAltOffOutlined";
import PersonOutlinedIcon from "@mui/icons-material/PersonOutlined";
import CheckBoxOutlinedIcon from "@mui/icons-material/CheckBoxOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import FlagCircleOutlinedIcon from "@mui/icons-material/FlagCircleOutlined";
import ViewColumnOutlinedIcon from "@mui/icons-material/ViewColumnOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import BlockIcon from "@mui/icons-material/Block";
import SearchField from "../../general/SearchField";
import UserAvatar from "../../general/UserAvatar";
import FilterPanel from "./FilterPanel";
import ActiveFilterChips from "./ActiveFilterChips";
import { TASK_PRIORITIES, TASK_TYPES } from "../../../constants/tasks";
import { memberLabel } from "../../../utils/people";
import { labelTone } from "../../../utils/task";
import { EMPTY_TASK_FILTERS, NO_MILESTONE_VALUE, changeFilterGroup, hasTaskFilters } from "../../../utils/taskFilters";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";

// the Filter window's types, in order; `id` is the filter's name in EMPTY_TASK_FILTERS
const filterGroups = ({ members, columns, labels, milestones = [], hideMilestone = false, multiAssignee = false }) => [
  {
    id: multiAssignee ? "assigneeIds" : "assigneeId",
    ...(multiAssignee ? {
      multiple: true,
      toggle: { id: "includeSubtaskAssignees", label: "Include subtask assignees" },
    } : {}),
    name: "Assignee",
    anyLabel: "Any assignee",
    Icon: PersonOutlinedIcon,
    searchPlaceholder: "Search people…",
    emptyText: "No members in this project yet.",
    options: members.map((member) => ({
      value: member.userId,
      label: memberLabel(member),
      secondary: member.email,
      avatar: <UserAvatar user={member} size={30} />,
    })),
  },
  {
    id: "type",
    name: "Type",
    anyLabel: "Any type",
    Icon: CheckBoxOutlinedIcon,
    options: Object.values(TASK_TYPES),
  },
  {
    id: "priority",
    name: "Priority",
    anyLabel: "Any priority",
    Icon: FlagOutlinedIcon,
    options: Object.values(TASK_PRIORITIES),
  },
  {
    id: "statusId",
    name: "Status",
    anyLabel: "Any status",
    Icon: ViewColumnOutlinedIcon,
    options: columns.map((column) => ({ value: column.id, label: column.name })),
  },
  {
    id: "label",
    name: "Label",
    anyLabel: "Any label",
    Icon: LabelOutlinedIcon,
    searchPlaceholder: "Search labels…",
    emptyText: "No labels used yet. Add one to a task to filter by it.",
    options: labels.map((label) => ({ value: label, label, dotTone: labelTone(label) })),
  },
  ...(!hideMilestone
      ? [
        {
          id: "milestoneId",
          name: "Milestone",
          anyLabel: "Any milestone",
          Icon: FlagCircleOutlinedIcon,
          searchPlaceholder: "Search milestones…",
          emptyText: "No milestones in this project yet.",
          options: [
            { value: NO_MILESTONE_VALUE, label: "No milestone" },
            ...milestones.map((m) => ({ value: m.id, label: m.name })),
          ],
        },
      ]
      : []),
  {
    id: "blockedOnly",
    name: "Dependencies",
    anyLabel: "Any task",
    Icon: BlockIcon,
    options: [{ value: true, label: "Blocked tasks only", secondary: "Waiting on an open blocker", Icon: BlockIcon }],
  },
  {
    id: "overdueOnly",
    name: "Due date",
    anyLabel: "Any task",
    Icon: EventBusyOutlinedIcon,
    options: [{ value: true, label: "Overdue tasks only", secondary: "Due date passed and not done", Icon: EventBusyOutlinedIcon }],
  },
];

// The Board and Backlog's filter row (Jira's "filter by"): the search box (title or key), the Filter button with
// its two-pane window (Assignee / Type / Priority / Status / Label / Milestone / Dependencies, the last one for tasks
// with an open blocker, PMP-45), the picked filters as chips, and how many tasks show. Board/Backlog allow multiple assignees; the backend does the
// matching (useTaskFilterMatches).
// `match` is that hook's result, `shown` / `total` count the tasks for "Showing 4 of 23 tasks",
// `actions` sits on the right (e.g. Create sprint, Create task).
const TaskFilterBar = ({
                         filters,
                         onChange,
                         members,
                         columns,
                         milestones = [],
                         hideMilestone = false,
                         multiAssignee = false,
                         labels,
                         match,
                         shown,
                         total,
                         actions,
                       }) => {
  const groups = filterGroups({ members, columns, labels, milestones, hideMilestone, multiAssignee });
  const filtering = hasTaskFilters(filters);

  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: { xs: 1, sm: 1.5 } }}>
        {/* phones: the search fills the row beside the compact Filter button */}
        <SearchField
          value={filters.q}
          onChange={(q) => onChange({ ...filters, q })}
          placeholder="Search by title or key"
          sx={{ width: { xs: "auto", sm: 260 }, flex: { xs: "1 1 0", sm: "0 0 auto" }, minWidth: 0, "& .MuiInputBase-root": { height: 40 } }}
        />
        <FilterPanel filters={filters} onChange={onChange} groups={groups} />
        {filtering && (
          <Button
            color="inherit"
            startIcon={<FilterAltOffOutlinedIcon />}
            onClick={() => onChange(EMPTY_TASK_FILTERS)}
            sx={{ height: 40, color: "text.secondary" }}
          >
            Clear filters
          </Button>
        )}
        {/* phones: the actions get a row of their own */}
        {actions && <Box sx={{ ml: { sm: "auto" }, width: { xs: "100%", sm: "auto" } }}>{actions}</Box>}
      </Box>

      {filtering && (
        <Box sx={{ mt: 1.25, display: "flex", flexDirection: "column", gap: 1 }}>
          <ActiveFilterChips
              filters={filters}
              groups={groups}
              onRemove={(id) => {
                if (id === "sprintId") {
                  onChange({ ...filters, sprintId: null });
                  return;
                }
                onChange(changeFilterGroup(filters, groups.find((group) => group.id === id), null));
              }}
          />
          {match.error ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={match.reload}>
                  Try again
                </Button>
              }
            >
              {match.error}
            </Alert>
          ) : (
            <Box>
              <Typography variant="body2" color="text.secondary" aria-live="polite">
                {match.loading && match.matches === null ? "Filtering…" : `Showing ${shown} of ${total} ${total === 1 ? "task" : "tasks"}`}
              </Typography>
              {/* a thin line while the backend answers, so a slow filter doesn't look stuck */}
              <LinearProgress sx={{ mt: 0.75, height: 2, borderRadius: 1, visibility: match.loading ? "visible" : "hidden" }} />
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default TaskFilterBar;
