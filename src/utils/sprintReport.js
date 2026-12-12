// Sprint report helpers (R22, PMP-55, backend reports-docs.md §5). Pure, so they can be unit tested.
import { formatEstimate } from "./task.js";

export const SPRINT_REPORT_ERROR_MESSAGES = {
    ACCESS_DENIED: "Only project members can see the sprint report.",
    RESOURCE_NOT_FOUND: "Sprint not found.",
    CONFLICT: "Sprint has not started.",
};

// the state pill: its soft fill and text (`tint.<tint>`) and its icon's color
export const SPRINT_REPORT_STATUS = {
    ACTIVE: { label: "Active", tint: "info", icon: "info.main" },
    COMPLETED: { label: "Completed", tint: "success", icon: "chart.done" },
    CANCELLED: { label: "Cancelled", tint: "danger", icon: "error.main" },
};

// the goal's outcome under it: a dot and the words in the outcome's color
export const GOAL_ACHIEVED_META = {
    YES: { label: "Met", text: "tint.success.text", dot: "chart.done" },
    PARTIALLY: { label: "Partly met", text: "tint.warning.text", dot: "chart.carried" },
    NO: { label: "Not met", text: "tint.danger.text", dot: "error.main" },
};

export const sprintReportStatusMeta = (status) =>
    SPRINT_REPORT_STATUS[status] ?? { label: status, tint: "neutral", icon: "text.secondary" };

export const goalAchievedMeta = (value) =>
    GOAL_ACHIEVED_META[value] ?? { label: value, text: "text.secondary", dot: "text.disabled" };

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
        name: sprint.name,
        status: sprint.status,
        startDate: sprint.startDate ?? null,
        endDate: sprint.endDate ?? null,
        label:
            sprint.status === "ACTIVE"
                ? `${sprint.name} (Active)`
                : sprint.status === "CANCELLED"
                    ? `${sprint.name} (Cancelled)`
                    : sprint.name,
    }));
};

// the selector's arrows: the options are newest first, so "older" is the next one and "newer" the one before
export const adjacentSprintIds = (options = [], sprintId = null) => {
    const index = options.findIndex((option) => option.value === String(sprintId));
    if (index === -1) return { older: null, newer: null };
    return { older: options[index + 1]?.value ?? null, newer: options[index - 1]?.value ?? null };
};

// Default sprint (reports-docs.md §9.2, AC 16): last ended sprint, else active sprint, else null.
export const defaultSprintReportId = (activeSprints = [], endedSprints = []) => {
    const lastEnded = endedSprints.find((sprint) => sprint.status === "COMPLETED" || sprint.status === "CANCELLED");
    if (lastEnded) return String(lastEnded.id);
    const active = activeSprints.find((sprint) => sprint.status === "ACTIVE");
    return active ? String(active.id) : null;
};

// dates are calendar days, read in UTC so a time zone never moves them
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const asDate = (iso) => new Date(`${iso}T00:00:00Z`);
const DAY_MS = 24 * 60 * 60 * 1000;
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dayOnly = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" });
const isDay = (iso) => typeof iso === "string" && ISO_DAY.test(iso);

// whole days from `from` to `to` (negative when `to` is earlier)
export const daysBetween = (from, to) => Math.round((asDate(to) - asDate(from)) / DAY_MS);

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

// "Dec 11 – 24, 2026", "Nov 28 – Dec 11, 2026", "Dec 28, 2026 – Jan 10, 2027"; "" without both dates
export const sprintDateRange = (startDate, endDate) => {
    if (!isDay(startDate) || !isDay(endDate)) return "";
    const [startYear, startMonth] = startDate.split("-");
    const [endYear, endMonth] = endDate.split("-");
    if (startYear !== endYear) {
        return `${monthDay.format(asDate(startDate))}, ${startYear} – ${monthDay.format(asDate(endDate))}, ${endYear}`;
    }
    const end = startMonth === endMonth ? dayOnly.format(asDate(endDate)) : monthDay.format(asDate(endDate));
    return `${monthDay.format(asDate(startDate))} – ${end}, ${endYear}`;
};

// after the dates: when an ended sprint ended against its plan ("Ended Dec 11, 13 days early"), or how much time an
// active one has left by the server's `today`; "" when the dates aren't there
export const sprintEndText = (sprint, today) => {
    if (!sprint) return "";
    const { status, endDate, endedOn } = sprint;
    if ((status === "COMPLETED" || status === "CANCELLED") && isDay(endedOn)) {
        const verb = status === "COMPLETED" ? "Ended" : "Cancelled";
        const sameYear = isDay(endDate) && endDate.slice(0, 4) === endedOn.slice(0, 4);
        const day = sameYear ? monthDay.format(asDate(endedOn)) : `${monthDay.format(asDate(endedOn))}, ${endedOn.slice(0, 4)}`;
        if (!isDay(endDate)) return `${verb} ${day}`;
        const early = daysBetween(endedOn, endDate);
        if (early > 0) return `${verb} ${day}, ${plural(early, "day")} early`;
        if (early < 0) return `${verb} ${day}, ${plural(-early, "day")} late`;
        return `${verb} ${day}, on time`;
    }
    if (status === "ACTIVE" && isDay(endDate) && isDay(today)) {
        const left = daysBetween(today, endDate);
        if (left > 0) return `${plural(left, "day")} left`;
        if (left === 0) return "Last day today";
        return `${plural(-left, "day")} past the end date`;
    }
    return "";
};

const points = (value) => `${formatEstimate(value ?? 0)} ${value === 1 ? "pt" : "pts"}`;

// the big number and the line under it: completion in points (in tasks when no points were committed), then
// "5 of 25 points · 1 of 2 tasks"; "–" for a sprint without saved numbers (Jira-imported, nothing committed)
export const sprintCompletion = (report) => {
    const percent = report?.completionPercent?.points ?? report?.completionPercent?.tasks;
    const committed = report?.committed;
    const completed = report?.completed;
    const detail = [];
    if (committed?.points != null && completed?.points != null) {
        const unit = committed.points === 1 ? "point" : "points";
        detail.push(`${formatEstimate(completed.points)} of ${formatEstimate(committed.points)} ${unit}`);
    }
    if (committed?.tasks != null && completed?.tasks != null) {
        detail.push(`${completed.tasks} of ${plural(committed.tasks, "task")}`);
    }
    return {
        percent: percent == null ? "–" : `${percent}%`,
        text: report?.live ? "of the planned work is done so far" : "of the planned work got done",
        detail: detail.join(" · "),
    };
};

// the bar under it and its legend: done, then carried over (an active sprint: not done yet), in points when there
// are any, else in tasks; [] when the sprint has no saved numbers
export const sprintOutcomeParts = (report) => {
    if (!report) return [];
    const done = report.completed;
    const rest = report.live ? report.notDone : report.carriedOver;
    if (!done || !rest) return [];
    const unit = (done.points ?? 0) + (rest.points ?? 0) > 0 ? "points" : "tasks";
    return [
        {
            key: "done",
            label: "Done",
            tone: "chart.done",
            value: done[unit] ?? 0,
            detail: `${points(done.points)} · ${plural(done.tasks ?? 0, "task")}`,
        },
        report.live
            ? {
                key: "notDone",
                label: "Not done yet",
                tone: "info.main",
                value: rest[unit] ?? 0,
                detail: `${points(rest.points)} · ${plural(rest.tasks ?? 0, "task")} still open`,
            }
            : {
                key: "carriedOver",
                label: "Carried over",
                tone: "chart.carried",
                value: rest[unit] ?? 0,
                detail: `${points(rest.points)} · ${plural(rest.tasks ?? 0, "task")} didn't make it`,
            },
    ];
};

// one sentence on scope changes after the start; "" when the backend sent neither number
export const sprintScopeText = (report) => {
    const added = report?.added;
    const removed = report?.removed;
    if (!added && !removed) return "";
    const change = (metric, verb) =>
        metric?.tasks ? `${plural(metric.tasks, "task")} (${points(metric.points)}) ${verb}` : "";
    const parts = [change(added, "added"), change(removed, "removed")].filter(Boolean);
    if (parts.length === 0) return "The plan held: nothing was added or removed during the sprint.";
    return `The plan changed: ${parts.join(" and ")} after the start.`;
};

// how each task ended, for the Outcome column: a dot and the words
export const SPRINT_TASK_OUTCOMES = {
    completed: { label: "Done", tone: "chart.done" },
    carriedOver: { label: "Carried over", tone: "chart.carried" },
    notDone: { label: "Not done yet", tone: "info.main" },
    removed: { label: "Removed", tone: "text.disabled" },
};

// The task tabs: All (every task once, oldest first), then each list as the backend sends it. A task added after the
// start is also in the list of how it ended, which gives it its outcome everywhere; `added` marks it.
export const sprintTaskTabs = (report) => {
    const lists = report?.tasks ?? {};
    const restList = report?.live ? "notDone" : "carriedOver";
    const ending = ["completed", restList, "removed"];
    const addedIds = new Set((lists.addedAfterStart ?? []).map((item) => item.taskId));

    const outcomeOf = new Map();
    for (const list of ending) {
        for (const item of lists[list] ?? []) {
            if (!outcomeOf.has(item.taskId)) outcomeOf.set(item.taskId, list);
        }
    }
    const withOutcome = (items, list) =>
        (items ?? []).map((item) => ({
            ...item,
            outcome: list ?? outcomeOf.get(item.taskId) ?? null,
            added: addedIds.has(item.taskId),
        }));

    const all = new Map();
    for (const list of ending) {
        for (const item of withOutcome(lists[list], list)) if (!all.has(item.taskId)) all.set(item.taskId, item);
    }
    for (const item of withOutcome(lists.addedAfterStart)) if (!all.has(item.taskId)) all.set(item.taskId, item);

    return [
        { id: "all", label: "All", items: [...all.values()].sort((a, b) => a.taskId - b.taskId) },
        { id: "completed", label: "Done", items: withOutcome(lists.completed, "completed") },
        { id: restList, label: SPRINT_TASK_OUTCOMES[restList].label, items: withOutcome(lists[restList], restList) },
        { id: "removed", label: "Removed", items: withOutcome(lists.removed, "removed") },
        { id: "added", label: "Added after start", items: withOutcome(lists.addedAfterStart) },
    ];
};

// under the list: "2 tasks" and the shown tasks' points ("25 pts"; unestimated ones count 0)
export const sprintTaskTotals = (items = []) => ({
    count: plural(items.length, "task"),
    points: points(items.reduce((sum, item) => sum + (item.points ?? 0), 0)),
});
