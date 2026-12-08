// The Board and Backlog filter bar (Jira's "filter by"). The backend does the filtering:
// GET /projects/{id}/tasks?q=&type=&priority=&statusId=&assigneeId=&label=&blockedOnly= (backend docs/tasks-docs.md
// §3.2, dependencies-docs.md §4); every filter that is set narrows the list. q matches the
// title or the key; blockedOnly (the Filter window's Dependencies → Blocked tasks only) keeps the tasks with an
// open blocker.

export const NO_MILESTONE_VALUE = "NONE";

// nothing picked: every task shows
export const EMPTY_TASK_FILTERS = {
  q: "",
  assigneeId: null,
  assigneeIds: null,
  includeSubtaskAssignees: false,
  type: null,
  priority: null,
  statusId: null,
  label: null,
  milestoneId: null,
  sprintId: null,
  // null, not false: the Filter window counts and checks "Any task" by null like its other groups
  blockedOnly: null,
  overdueOnly: null,
};

const PICKED = ["assigneeId", "type", "priority", "statusId", "label", "sprintId"];

// the query params for the backend: trimmed search, and only the filters that are set
export const taskFilterParams = (filters) => {
  const params = {};
  const q = (filters.q ?? "").trim();
  if (q) params.q = q;
  PICKED.forEach((name) => {
    if (filters[name] !== null && filters[name] !== undefined && filters[name] !== "") params[name] = filters[name];
  });
  // CSV query value avoids Axios array-bracket encoding. Canonical order keeps the request key stable.
  const assigneeIds = [...new Set(filters.assigneeIds ?? [])].sort((a, b) => a - b);
  if (assigneeIds.length > 0) {
    delete params.assigneeId;
    params.assigneeIds = assigneeIds.join(",");
  }
  if (filters.includeSubtaskAssignees && (assigneeIds.length || params.assigneeId != null)) {
    params.includeSubtaskAssignees = true;
  }
  if (filters.milestoneId === NO_MILESTONE_VALUE) {
    params.noMilestone = true;
  } else if (filters.milestoneId !== null && filters.milestoneId !== undefined && filters.milestoneId !== "") {
    params.milestoneId = filters.milestoneId;
  }
  // only sent when on: null, false or missing means "no dependency filter"
  if (filters.blockedOnly) params.blockedOnly = true;
  if (filters.overdueOnly) params.overdueOnly = true;
  return params;
};

// how many filters are set (the search counts as one)
export const countTaskFilters = (filters) =>
  Object.keys(taskFilterParams(filters)).filter((key) => key !== "includeSubtaskAssignees").length;

export const hasTaskFilters = (filters) => countTaskFilters(filters) > 0;

// how many of these filter groups ({ id }) have a value: the Filter window's count. It reads the window's own groups,
// so the Timeline's filters (milestone, sprint, ...) count as well as the Board's
export const hasPickedValue = (value) => Array.isArray(value) ? value.length > 0 : value != null && value !== "" && value !== false;

export const countSetFilters = (filters, groups) => groups.filter(({ id }) => hasPickedValue(filters[id])).length;

export const toggleFilterValue = (values, value) => {
  const selected = values ?? [];
  const next = selected.includes(value) ? selected.filter((id) => id !== value) : [...selected, value];
  return next.length ? next : null;
};

// Clearing the assignee group also resets its subtask mode. Other groups are untouched.
export const changeFilterGroup = (filters, group, value) => ({
  ...filters,
  [group.id]: value,
  ...(group.toggle && !hasPickedValue(value) ? { [group.toggle.id]: false } : {}),
});

export const clearFilterGroups = (filters, groups) =>
  groups.reduce((next, group) => changeFilterGroup(next, group, null), filters);

// Show all picked names for multi-select; other groups retain the single-selection behavior.
export const pickedLabel = (group, value) => {
  if (!hasPickedValue(value)) return "";
  if (group.multiple) {
    return value.map((id) => group.options.find((option) => option.value === id)?.label ?? `#${id}`).join(", ");
  }
  return group.options.find((option) => option.value === value)?.label ?? `#${value}`;
};

export const filterGroupLabel = (group, filters) => {
  const label = pickedLabel(group, filters[group.id]);
  return label && group.toggle && filters[group.toggle.id] ? `${label} (incl. subtasks)` : label;
};
