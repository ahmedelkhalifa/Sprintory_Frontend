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

export const typeLabel = (type) => TYPE_LABELS[type] ?? type;
export const priorityLabel = (priority) => PRIORITY_LABELS[priority] ?? priority;
// the Milestones card shows this many open milestones; the full list is on the Overview
export const MILESTONE_CARD_MAX = 3;

// the card's milestones, most urgent first: overdue ones (the longest overdue first), then the rest by nearest target
// date; reached ones are left out (a milestone has no "at risk" status in the backend)
export const urgentMilestones = (milestones = [], max = MILESTONE_CARD_MAX) => {
    const rank = (milestone) => (milestone.status === "OVERDUE" ? 0 : 1);
    const day = (milestone) => milestone.targetDate ?? "9999-12-31";
    return milestones
        .filter((milestone) => milestone.status !== "REACHED")
        .sort((a, b) => rank(a) - rank(b) || day(a).localeCompare(day(b)) || String(a.name).localeCompare(String(b.name)))
        .slice(0, max);
};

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
    count === 1
        ? "1 task has no estimate and counts as 0 points."
        : `${count} tasks have no estimate and count as 0 points.`;

// dates are calendar days, read in UTC so a time zone never moves them
const asDate = (iso) => new Date(`${iso}T00:00:00Z`);
const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthDayYear = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// "Nov 9": a week's label under the trend chart
export const shortDay = (iso) => (iso ? monthDay.format(asDate(iso)) : "");

// the date filter's text, "Nov 11 – Dec 11"; with the years when the range isn't all in `currentYear`
export const trendRangeLabel = (from, to, currentYear) => {
    if (!from || !to) return "Last 30 days";
    const year = String(currentYear);
    const format = from.startsWith(year) && to.startsWith(year) ? monthDay : monthDayYear;
    return `${format.format(asDate(from))} – ${format.format(asDate(to))}`;
};

// the overall card's rows, keyed like TASK_STAGES
export const progressStatusRows = (summary) => [
    { key: "DONE", label: "Done", tasks: summary?.doneTasks ?? 0, points: summary?.donePoints ?? 0 },
    { key: "IN_PROGRESS", label: "In progress", tasks: summary?.inProgressTasks ?? 0, points: summary?.inProgressPoints ?? 0 },
    { key: "TODO", label: "To do", tasks: summary?.todoTasks ?? 0, points: summary?.todoPoints ?? 0 },
];

// the middle of the overall donut; the backend's percent, "–" when it has none
export const completionText = (summary) => (summary?.percentComplete == null ? "–" : `${summary.percentComplete}%`);

// what the percent counts (AC 7, AC 8): story points when any task has them, else tasks
export const completionBasisText = (summary) =>
    summary?.percentBasis === "TASKS" ? "By number of tasks" : "By story points";

// "Needs attention": the three risks always in the same order, as rows of the Overview's Status section (SignalRow): a
// name, a count and the list that shows them (reports-docs.md §9.1); one at 0 has neither a count nor a link
export const progressRiskRows = (risks, links) =>
    [
        { id: "overdue", title: "Overdue tasks", count: risks?.overdueTasks ?? 0, tone: "warning.main", to: links.overdue },
        { id: "blocked", title: "Blocked tasks", count: risks?.blockedTasks ?? 0, tone: "error.main", to: links.blocked },
        { id: "conflicts", title: "Schedule conflicts", count: risks?.scheduleConflicts ?? 0, tone: "warning.main", to: links.conflicts },
    ].map(({ count, to, ...row }) => ({
        ...row,
        pill: count > 0 ? String(count) : null,
        label: String(count),
        to: count > 0 ? to : null,
    }));

// done as a whole percent of total, 0 when there's nothing
export const donePercent = (done, total) => (total > 0 ? Math.round((done * 100) / total) : 0);

// a breakdown row's numbers in words, for its donut part and screen readers: "10 of 21 tasks done, 34 of 70 points"
export const breakdownText = (row) =>
    `${row.doneTasks} of ${row.totalTasks} ${row.totalTasks === 1 ? "task" : "tasks"} done, ` +
    `${row.donePoints ?? 0} of ${row.totalPoints ?? 0} points`;

// the donuts' parts: each row's tasks, and how many of them are done (the solid piece of the part)
export const breakdownSegments = (rows = []) =>
    rows.map((row) => ({ key: row.key, label: row.label, value: row.totalTasks, done: row.doneTasks, tone: row.tone }));

// the bar view of a breakdown: each row's bar as long as its tasks, on one scale for the card (the biggest row fills
// it), and solid as far as they're done. `widthPercent` and `donePercent` are 0–100
export const breakdownBars = (rows = []) => {
    const max = Math.max(0, ...rows.map((row) => row.totalTasks ?? 0));
    return rows.map((row) => ({
        ...row,
        widthPercent: max > 0 ? ((row.totalTasks ?? 0) * 100) / max : 0,
        donePercent: row.totalTasks > 0 ? ((row.doneTasks ?? 0) * 100) / row.totalTasks : 0,
    }));
};

// How the charts are drawn, picked by each person and kept in this browser (not a filter, so not in the url):
// donuts by default, or bars
export const PROGRESS_CHARTS = ["donut", "bars"];
const CHART_KEY = "sprintory.progressChart";

// storage can be blocked or hold anything, so a read falls back to donuts
export const loadProgressChart = () => {
    try {
        const saved = globalThis.localStorage.getItem(CHART_KEY);
        return PROGRESS_CHARTS.includes(saved) ? saved : "donut";
    } catch {
        return "donut";
    }
};

export const saveProgressChart = (chart) => {
    try {
        globalThis.localStorage.setItem(CHART_KEY, chart);
    } catch {
        // the choice then lasts until the page is left
    }
};

// By assignee's donut: how many people get a color of their own (the theme's chart.people); the rest share one
export const ASSIGNEE_COLORS = 8;
export const UNASSIGNED_TONE = "text.disabled";
export const OTHER_PEOPLE_TONE = "text.secondary";

// By assignee's rows, each with its key, label and color: the people, in the backend's order, take chart.people's
// colors in turn (that order keeps neighbouring parts apart for color-blind readers), Unassigned stays gray and is
// muted, and anyone past the palette shares one neutral (`other`)
export const assigneeChartRows = (rows = []) => {
    const people = rows.filter((row) => row.userId != null);
    return rows.map((row) => {
        if (row.userId == null) return { ...row, key: "unassigned", label: row.name, tone: UNASSIGNED_TONE, muted: true };
        const slot = people.indexOf(row);
        const other = slot >= ASSIGNEE_COLORS;
        return { ...row, key: String(row.userId), label: row.name, tone: other ? OTHER_PEOPLE_TONE : `chart.people.${slot}`, other };
    });
};

// the donut's parts from those rows: the colored people, then everyone past the palette as one "Others" part, then
// Unassigned
export const assigneeSegments = (chartRows = []) => {
    const others = chartRows.filter((row) => row.other);
    const sum = (key) => others.reduce((total, row) => total + row[key], 0);
    return [
        ...breakdownSegments(chartRows.filter((row) => row.userId != null && !row.other)),
        ...(others.length
            ? [{ key: "others", label: "Others", value: sum("totalTasks"), done: sum("doneTasks"), tone: OTHER_PEOPLE_TONE }]
            : []),
        ...breakdownSegments(chartRows.filter((row) => row.userId == null)),
    ];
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
