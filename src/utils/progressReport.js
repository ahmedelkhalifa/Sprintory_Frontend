// Progress report helpers (R22, PMP-55, backend reports-docs.md §4). Pure, so they can be unit tested.
import { projectTabPath } from "./project.js";
import { rangeDays } from "./workload.js";

export const PROGRESS_MAX_DAYS = 366;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const PROGRESS_ERROR_MESSAGES = {
    ACCESS_DENIED: "Only project members can see the progress report.",
    RESOURCE_NOT_FOUND: "Project, sprint, or milestone not found.",
    BAD_REQUEST: null,
};

export const TYPE_LABELS = {
    STORY: "Story",
    TASK: "Task",
    BUG: "Bug",
};

export const PRIORITY_LABELS = {
    HIGHEST: "Highest",
    HIGH: "High",
    MEDIUM: "Medium",
    LOW: "Low",
    LOWEST: "Lowest",
};

export const MILESTONE_STATUS_META = {
    REACHED: { label: "Reached", tone: "success.main" },
    OVERDUE: { label: "Overdue", tone: "error.main" },
    UPCOMING: { label: "Upcoming", tone: "info.main" },
    EMPTY: { label: "Empty", tone: "text.secondary" },
};

export const typeLabel = (type) => TYPE_LABELS[type] ?? type;
export const priorityLabel = (priority) => PRIORITY_LABELS[priority] ?? priority;
export const milestoneStatusMeta = (status) =>
    MILESTONE_STATUS_META[status] ?? { label: status, tone: "text.secondary" };

// Validates { from, to } for the trend range (reports-docs.md §4.1).
export const validateProgressRange = ({ from, to }) => {
    const hasFrom = Boolean(from);
    const hasTo = Boolean(to);
    if (!hasFrom && !hasTo) return "";
    if (hasFrom !== hasTo) return "Provide both from and to, or neither.";
    if (!ISO_DAY.test(from) || !ISO_DAY.test(to)) return "Enter valid dates.";
    if (from > to) return "'from' must not be after 'to'.";
    if (rangeDays({ from, to }) > PROGRESS_MAX_DAYS) {
        return `The date range cannot exceed ${PROGRESS_MAX_DAYS} days.`;
    }
    return "";
};

// Builds clean query params for GET /projects/{id}/reports/progress
export const progressReportParams = ({ from, to, sprintId, milestoneId } = {}) => ({
    ...(from && to && { from, to }),
    ...(sprintId && { sprintId }),
    ...(milestoneId && { milestoneId }),
});

export const unestimatedTasksText = (count) =>
    `${count} ${count === 1 ? "task has" : "tasks have"} no estimate and count as 0 points.`;

// Formats the headline & secondary line for the summary card (AC 7, AC 8)
export const progressSummaryText = (summary) => {
    if (!summary) return { headline: "—", subline: "", percent: 0 };
    const percent = summary.percentComplete ?? 0;
    const tasksText = `${summary.doneTasks} / ${summary.totalTasks} tasks`;
    const pointsText = `${summary.donePoints} / ${summary.totalPoints} points`;

    if (summary.percentBasis === "TASKS") {
        return {
            headline: summary.percentComplete == null ? tasksText : `${tasksText} (${percent}%)`,
            subline: pointsText,
            percent,
        };
    }
    return {
        headline: summary.percentComplete == null ? pointsText : `${pointsText} (${percent}%)`,
        subline: tasksText,
        percent,
    };
};

// Builds URLs for the Risks section (reports-docs.md §4.4 & §9.1):
// overdueOnly / blockedOnly open the project's task list (backlog in Scrum, board in Kanban) with the active filters;
// scheduleConflicts opens the Timeline, in Scrum on the same sprint or on all of them (its own default is the running one).
export const progressRiskLinks = (workspace, project, { sprintId, milestoneId } = {}) => {
    const listBase = projectTabPath(workspace, project, project.template === "SCRUM" ? "backlog" : "board");
    const shared = new URLSearchParams();
    if (project.template === "SCRUM" && sprintId) shared.set("sprintId", String(sprintId));
    if (milestoneId) shared.set("milestoneId", String(milestoneId));

    const buildListUrl = (flag) => {
        const params = new URLSearchParams(shared);
        params.set(flag, "true");
        return `${listBase}?${params.toString()}`;
    };

    return {
        overdue: buildListUrl("overdueOnly"),
        blocked: buildListUrl("blockedOnly"),
        conflicts: `${projectTabPath(workspace, project, "timeline")}${
            project.template === "SCRUM" ? `?sprint=${sprintId || "all"}` : ""
        }`,
    };
};