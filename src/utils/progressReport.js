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

// shown as colored words in the Milestones table, so Upcoming stays gray: blue words there would read as a link
export const MILESTONE_STATUS_META = {
    REACHED: { label: "Reached", tone: "success.main" },
    OVERDUE: { label: "Overdue", tone: "error.main" },
    UPCOMING: { label: "Upcoming", tone: "text.secondary" },
    EMPTY: { label: "No tasks yet", tone: "text.secondary" },
};

export const typeLabel = (type) => TYPE_LABELS[type] ?? type;
export const priorityLabel = (priority) => PRIORITY_LABELS[priority] ?? priority;
export const milestoneStatusMeta = (status) =>
    MILESTONE_STATUS_META[status] ?? { label: status, tone: "text.secondary" };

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

// "Dec 20" in `currentYear`, "Jan 31, 2027" in any other (a milestone's target)
export const calendarDay = (iso, currentYear) => {
    if (!iso) return "";
    return (iso.startsWith(String(currentYear)) ? monthDay : monthDayYear).format(asDate(iso));
};

// the date filter's text, "Nov 11 – Dec 11"; with the years when the range isn't all in `currentYear`
export const trendRangeLabel = (from, to, currentYear) => {
    if (!from || !to) return "Last 30 days";
    const year = String(currentYear);
    const format = from.startsWith(year) && to.startsWith(year) ? monthDay : monthDayYear;
    return `${format.format(asDate(from))} – ${format.format(asDate(to))}`;
};

// the overall card's rows, keyed like TASK_STAGES so the card takes each stage's color from there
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

// "Attention" (the side card): the three risks always in the same order, each a label, its count and a color of its
// own (overdue red, blocked orange, conflicts purple); a risk with tasks links to the list that shows them
// (reports-docs.md §9.1), one at 0 has no link (`to: null`)
export const progressRiskItems = (risks, links) =>
    [
        { id: "overdue", label: "Overdue tasks", count: risks?.overdueTasks ?? 0, tone: "tint.danger.text", to: links.overdue },
        { id: "blocked", label: "Blocked tasks", count: risks?.blockedTasks ?? 0, tone: "tint.warning.text", to: links.blocked },
        {
            id: "conflicts",
            label: "Schedule conflicts",
            count: risks?.scheduleConflicts ?? 0,
            tone: "tint.discovery.text",
            to: links.conflicts,
        },
    ].map((item) => ({ ...item, to: item.count > 0 ? item.to : null }));

// done as a whole percent of total, 0 when there's nothing
export const donePercent = (done, total) => (total > 0 ? Math.round((done * 100) / total) : 0);

// one person's numbers in By assignee: done / total tasks, then done / total points
export const assigneeProgressText = (row) =>
    `${row.doneTasks} / ${row.totalTasks} · ${row.donePoints ?? 0} / ${row.totalPoints ?? 0} pts`;

// the same, in words, for the row's tooltip and screen readers
export const assigneeProgressTitle = (row) =>
    `${row.doneTasks} of ${row.totalTasks} ${row.totalTasks === 1 ? "task" : "tasks"} and ` +
    `${row.donePoints ?? 0} of ${row.totalPoints ?? 0} points done`;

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

// the donut's parts from those rows (tasks each): the colored people, then everyone past the palette as one
// "Others" part, then Unassigned
export const assigneeSegments = (chartRows = []) => {
    const part = (row) => ({ key: row.key, label: row.label, value: row.totalTasks, tone: row.tone });
    const others = chartRows.filter((row) => row.other);
    return [
        ...chartRows.filter((row) => row.userId != null && !row.other).map(part),
        ...(others.length
            ? [{ key: "others", label: "Others", value: others.reduce((sum, row) => sum + row.totalTasks, 0), tone: OTHER_PEOPLE_TONE }]
            : []),
        ...chartRows.filter((row) => row.userId == null).map(part),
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