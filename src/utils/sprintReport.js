// Sprint report helpers (R22, PMP-55, backend reports-docs.md §5). Pure, so they can be unit tested.
import { formatEstimate } from "./task.js";

export const SPRINT_REPORT_ERROR_MESSAGES = {
    ACCESS_DENIED: "Only project members can see the sprint report.",
    RESOURCE_NOT_FOUND: "Sprint not found.",
    CONFLICT: "Sprint has not started.",
};

export const SPRINT_REPORT_STATUS = {
    ACTIVE: { label: "Active", tone: "info.main" },
    COMPLETED: { label: "Completed", tone: "success.main" },
    CANCELLED: { label: "Cancelled", tone: "error.main" },
};

export const GOAL_ACHIEVED_META = {
    YES: { label: "Yes", tone: "success.main" },
    PARTIALLY: { label: "Partially", tone: "warning.main" },
    NO: { label: "No", tone: "error.main" },
};

export const sprintReportStatusMeta = (status) =>
    SPRINT_REPORT_STATUS[status] ?? { label: status, tone: "text.secondary" };

export const goalAchievedMeta = (value) =>
    GOAL_ACHIEVED_META[value] ?? { label: value, tone: "text.secondary" };

// Combines active sprint and paginated ended sprints into selector choices, newest first, excluding PLANNED (AC 16).
// If a report is loaded for a sprint not yet in the fetched pages, its sprint summary is included so the select stays valid.
export const buildSprintSelectorOptions = (activeSprints = [], endedSprints = [], currentReportSprint = null) => {
    const active = activeSprints.filter((sprint) => sprint.status === "ACTIVE");
    const startedEnded = endedSprints.filter((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED");

    const byId = new Map();
    for (const sprint of [...active, ...startedEnded]) {
        byId.set(String(sprint.id), sprint);
    }
    if (
        currentReportSprint &&
        currentReportSprint.status !== "PLANNED" &&
        !byId.has(String(currentReportSprint.id))
    ) {
        byId.set(String(currentReportSprint.id), currentReportSprint);
    }

    return Array.from(byId.values()).map((sprint) => ({
        value: String(sprint.id),
        label:
            sprint.status === "ACTIVE"
                ? `${sprint.name} (Active)`
                : sprint.status === "CANCELLED"
                    ? `${sprint.name} (Cancelled)`
                    : sprint.name,
    }));
};

// Default sprint (reports-docs.md §9.2, AC 16): last ended sprint, else active sprint, else null.
export const defaultSprintReportId = (activeSprints = [], endedSprints = []) => {
    const lastEnded = endedSprints.find((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED");
    if (lastEnded) return String(lastEnded.id);
    const active = activeSprints.find((sprint) => sprint.status === "ACTIVE");
    return active ? String(active.id) : null;
};

// Formats a { tasks, points } metric pair, rendering null as "–" (Jira-imported sprints, §5.3)
export const formatSprintMetric = (metric) => {
    if (!metric) return { points: "–", tasks: "–" };
    return {
        points: metric.points == null ? "–" : `${formatEstimate(metric.points)} pts`,
        tasks: metric.tasks == null ? "–" : String(metric.tasks),
    };
};

// Formats completionPercent { tasks, points } -> "77%" / "80%" or "–"
export const formatCompletionPercent = (completionPercent) => {
    if (!completionPercent) return { points: "–", tasks: "–" };
    return {
        points: completionPercent.points == null ? "–" : `${completionPercent.points}%`,
        tasks: completionPercent.tasks == null ? "–" : `${completionPercent.tasks}%`,
    };
};

// Builds the rows for the Sprint report metrics table (active vs ended sprints, §5.2 & §9.2)
export const sprintMetricRows = (report) => {
    if (!report) return [];
    const rows = [
        { key: "committed", label: "Committed", ...formatSprintMetric(report.committed) },
        { key: "added", label: "Added after start", ...formatSprintMetric(report.added) },
        { key: "removed", label: "Removed", ...formatSprintMetric(report.removed) },
        { key: "completed", label: "Completed", ...formatSprintMetric(report.completed) },
        report.live
            ? { key: "notDone", label: "Not done yet", ...formatSprintMetric(report.notDone) }
            : { key: "carriedOver", label: "Carried over", ...formatSprintMetric(report.carriedOver) },
        { key: "completionPercent", label: "Completion %", ...formatCompletionPercent(report.completionPercent) },
    ];
    return rows;
};