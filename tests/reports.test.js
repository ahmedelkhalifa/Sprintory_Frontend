import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    assigneeChartRows,
    assigneeSegments,
    breakdownBars,
    breakdownSegments,
    breakdownText,
    completionBasisText,
    completionText,
    donePercent,
    loadProgressChart,
    progressRiskLinks,
    progressRiskRows,
    progressStatusRows,
    saveProgressChart,
    shortDay,
    trendRangeLabel,
    unestimatedTasksText,
    urgentMilestones,
    validateProgressRange,
} from "../src/utils/progressReport.js";
import { projectMilestonesPath } from "../src/utils/project.js";
import {
    adjacentSprintIds,
    buildSprintSelectorOptions,
    daysBetween,
    defaultSprintReportId,
    goalAchievedMeta,
    sprintCompletion,
    sprintDateRange,
    sprintEndText,
    sprintOutcomeParts,
    sprintScopeText,
    sprintTaskTabs,
    sprintTaskTotals,
} from "../src/utils/sprintReport.js";
import {
    highestWeekText,
    historyHeadline,
    historyPersonText,
    historyTable,
    mondayOfWeek,
    presetWorkloadHistoryRange,
    sundayOfWeek,
    validateWorkloadHistoryRange,
    workloadHistoryPreset,
} from "../src/utils/workloadHistory.js";

describe("progressReport helpers", () => {
    it("validates trend date ranges up to 366 days", () => {
        assert.equal(validateProgressRange({ from: "", to: "" }), "");
        assert.equal(validateProgressRange({ from: "2026-11-08", to: "" }), "Provide both from and to, or neither.");
        assert.equal(validateProgressRange({ from: "2026-12-08", to: "2026-12-01" }), "'from' must not be after 'to'.");
        assert.equal(validateProgressRange({ from: "2025-01-01", to: "2026-01-05" }), "The date range cannot exceed 366 days.");
        assert.equal(validateProgressRange({ from: "2026-11-08", to: "2026-12-07" }), "");
    });

    it("shows the backend's percent and what it counts (AC 7, AC 8)", () => {
        assert.equal(completionText({ percentComplete: 37, percentBasis: "POINTS" }), "37%");
        assert.equal(completionText({ percentComplete: null }), "–");
        assert.equal(completionText(undefined), "–");
        assert.equal(completionBasisText({ percentBasis: "POINTS" }), "By story points");
        assert.equal(completionBasisText({ percentBasis: "TASKS" }), "By number of tasks");
    });

    it("lists the status rows in board order, keyed like the stages", () => {
        const rows = progressStatusRows({
            doneTasks: 9,
            donePoints: 23,
            inProgressTasks: 6,
            inProgressPoints: 21,
            todoTasks: 9,
            todoPoints: 18,
        });
        assert.deepEqual(rows, [
            { key: "DONE", label: "Done", tasks: 9, points: 23 },
            { key: "IN_PROGRESS", label: "In progress", tasks: 6, points: 21 },
            { key: "TODO", label: "To do", tasks: 9, points: 18 },
        ]);
        assert.deepEqual(progressStatusRows({}).map((row) => row.tasks), [0, 0, 0]);
    });

    it("lists the three risks in one order, linking only those with tasks", () => {
        const links = { overdue: "/o", blocked: "/b", conflicts: "/c" };
        assert.deepEqual(progressRiskRows({ overdueTasks: 2, blockedTasks: 0, scheduleConflicts: 1 }, links), [
            { id: "overdue", title: "Overdue tasks", tone: "warning.main", pill: "2", label: "2", to: "/o" },
            { id: "blocked", title: "Blocked tasks", tone: "error.main", pill: null, label: "0", to: null },
            { id: "conflicts", title: "Schedule conflicts", tone: "warning.main", pill: "1", label: "1", to: "/c" },
        ]);
        const none = progressRiskRows(null, links);
        assert.deepEqual(none.map((row) => [row.pill, row.to]), [[null, null], [null, null], [null, null]]);
    });

    const milestone = (id, status, targetDate, name = `M${id}`) => ({ id, name, status, targetDate });

    it("keeps the three most urgent open milestones: overdue first, then the nearest target", () => {
        const list = [
            milestone(1, "UPCOMING", "2026-12-30"),
            milestone(2, "REACHED", "2026-12-01"),
            milestone(3, "OVERDUE", "2026-12-10"),
            milestone(4, "EMPTY", "2026-12-20"),
            milestone(5, "OVERDUE", "2026-12-02"),
            milestone(6, "UPCOMING", "2026-12-18"),
        ];
        assert.deepEqual(urgentMilestones(list).map((m) => m.id), [5, 3, 6]);
        assert.deepEqual(urgentMilestones(list, 10).map((m) => m.id), [5, 3, 6, 4, 1]);
        // the report's own list isn't reordered
        assert.deepEqual(list.map((m) => m.id), [1, 2, 3, 4, 5, 6]);
        assert.deepEqual(urgentMilestones([milestone(7, "REACHED", "2026-12-01")]), []);
        assert.deepEqual(urgentMilestones(), []);
    });

    it("links to the Overview's Milestones section", () => {
        assert.equal(projectMilestonesPath({ slug: "acme" }, { id: 7 }), "/workspaces/acme/projects/7#milestones");
    });

    it("words the unestimated tasks, one or many", () => {
        assert.equal(unestimatedTasksText(1), "1 task has no estimate and counts as 0 points.");
        assert.equal(unestimatedTasksText(4), "4 tasks have no estimate and count as 0 points.");
    });

    it("formats days for the chart and the date filter", () => {
        assert.equal(shortDay("2026-11-09"), "Nov 9");
        assert.equal(trendRangeLabel("2026-11-11", "2026-12-11", 2026), "Nov 11 – Dec 11");
        assert.equal(trendRangeLabel("2025-12-01", "2026-01-05", 2026), "Dec 1, 2025 – Jan 5, 2026");
        assert.equal(trendRangeLabel("", "", 2026), "Last 30 days");
    });

    it("words a breakdown row and gives its donut part what's done of it", () => {
        const bugs = { key: "BUG", label: "Bug", tone: "error.main", doneTasks: 4, totalTasks: 8, donePoints: 11, totalPoints: 20 };
        assert.equal(breakdownText(bugs), "4 of 8 tasks done, 11 of 20 points");
        assert.equal(breakdownText({ doneTasks: 0, totalTasks: 1 }), "0 of 1 task done, 0 of 0 points");
        assert.deepEqual(breakdownSegments([bugs]), [{ key: "BUG", label: "Bug", value: 8, done: 4, tone: "error.main" }]);
        assert.equal(donePercent(4, 8), 50);
        assert.equal(donePercent(0, 0), 0);
    });

    it("gives each person in By assignee a color, Unassigned gray, and folds people past the palette", () => {
        const person = (id, totalTasks = 1) => ({ userId: id, name: `P${id}`, doneTasks: 0, totalTasks });
        const unassigned = { userId: null, name: "Unassigned", doneTasks: 1, totalTasks: 4 };

        const rows = assigneeChartRows([person(7, 3), unassigned, person(9, 2)]);
        assert.deepEqual(
            rows.map(({ key, label, tone, muted }) => ({ key, label, tone, muted })),
            [
                { key: "7", label: "P7", tone: "chart.people.0", muted: undefined },
                { key: "unassigned", label: "Unassigned", tone: "text.disabled", muted: true },
                { key: "9", label: "P9", tone: "chart.people.1", muted: undefined },
            ],
        );
        // people first, Unassigned last
        assert.deepEqual(
            assigneeSegments(rows).map(({ key, value, done }) => [key, value, done]),
            [["7", 3, 0], ["9", 2, 0], ["unassigned", 4, 1]],
        );

        const many = assigneeChartRows([...Array.from({ length: 10 }, (_, i) => person(i + 1, i + 1)), unassigned]);
        assert.equal(many[7].tone, "chart.people.7");
        assert.equal(many[8].tone, "text.secondary");
        assert.equal(many[8].other, true);
        const segments = assigneeSegments(many);
        assert.equal(segments.length, 10);
        assert.deepEqual(segments[8], { key: "others", label: "Others", value: 9 + 10, done: 0, tone: "text.secondary" });
        assert.equal(segments[9].key, "unassigned");
        assert.deepEqual(assigneeSegments(assigneeChartRows([])), []);
    });

    it("builds risk links for Scrum and Kanban with active filters", () => {
        const workspace = { slug: "acme" };
        const scrum = { id: 3, template: "SCRUM" };
        const kanban = { id: 4, template: "KANBAN" };

        const scrumLinks = progressRiskLinks(workspace, scrum, { sprintId: "42", milestoneId: "5" });
        assert.equal(scrumLinks.overdue, "/workspaces/acme/projects/3/backlog?sprintId=42&milestoneId=5&overdueOnly=true");
        assert.equal(scrumLinks.blocked, "/workspaces/acme/projects/3/backlog?sprintId=42&milestoneId=5&blockedOnly=true");
        assert.equal(scrumLinks.conflicts, "/workspaces/acme/projects/3/timeline?sprint=42");

        const kanbanLinks = progressRiskLinks(workspace, kanban, { sprintId: "42", milestoneId: "5" });
        assert.equal(kanbanLinks.overdue, "/workspaces/acme/projects/4/board?milestoneId=5&overdueOnly=true");
        assert.equal(kanbanLinks.conflicts, "/workspaces/acme/projects/4/timeline");
    });
});

describe("sprintReport helpers", () => {
    it("excludes PLANNED sprints and defaults to last ended sprint (AC 16)", () => {
        const current = [
            { id: 10, name: "Sprint 10", status: "PLANNED" },
            { id: 9, name: "Sprint 9", status: "ACTIVE" },
        ];
        const ended = [
            { id: 8, name: "Sprint 8", status: "COMPLETED" },
            { id: 7, name: "Sprint 7", status: "CANCELLED" },
        ];

        assert.equal(defaultSprintReportId(current, ended), "8");
        assert.equal(defaultSprintReportId(current, []), "9");
        assert.equal(defaultSprintReportId([{ id: 10, name: "Sprint 10", status: "PLANNED" }], []), null);

        const options = buildSprintSelectorOptions(current, ended);
        assert.deepEqual(
            options.map((o) => o.value),
            ["9", "8", "7"],
        );
        // the arrows: older is further down the newest-first list
        assert.deepEqual(adjacentSprintIds(options, "8"), { older: "7", newer: "9" });
        assert.deepEqual(adjacentSprintIds(options, "9"), { older: "8", newer: null });
        assert.deepEqual(adjacentSprintIds(options, "7"), { older: null, newer: "8" });
        assert.deepEqual(adjacentSprintIds(options, "1"), { older: null, newer: null });
    });

    it("words the sprint's dates and when it ended against its plan", () => {
        assert.equal(sprintDateRange("2026-12-11", "2026-12-24"), "Dec 11 – 24, 2026");
        assert.equal(sprintDateRange("2026-11-28", "2026-12-11"), "Nov 28 – Dec 11, 2026");
        assert.equal(sprintDateRange("2026-12-28", "2027-01-10"), "Dec 28, 2026 – Jan 10, 2027");
        assert.equal(sprintDateRange(null, "2026-12-24"), "");
        assert.equal(daysBetween("2026-12-11", "2026-12-24"), 13);

        const ended = { status: "COMPLETED", endDate: "2026-12-24", endedOn: "2026-12-11" };
        assert.equal(sprintEndText(ended), "Ended Dec 11, 13 days early");
        assert.equal(sprintEndText({ ...ended, endedOn: "2026-12-25" }), "Ended Dec 25, 1 day late");
        assert.equal(sprintEndText({ ...ended, endedOn: "2026-12-24" }), "Ended Dec 24, on time");
        assert.equal(sprintEndText({ ...ended, endDate: "2027-01-02", endedOn: "2026-12-30" }), "Ended Dec 30, 2026, 3 days early");
        assert.equal(sprintEndText({ ...ended, status: "CANCELLED" }), "Cancelled Dec 11, 13 days early");
        const active = { status: "ACTIVE", endDate: "2026-12-24", endedOn: null };
        assert.equal(sprintEndText(active, "2026-12-19"), "5 days left");
        assert.equal(sprintEndText(active, "2026-12-24"), "Last day today");
        assert.equal(sprintEndText(active, "2026-12-26"), "2 days past the end date");
        assert.equal(sprintEndText(null), "");
    });

    it("sums up an ended sprint like the design: 20%, the bar parts and the scope line", () => {
        const report = {
            live: false,
            committed: { tasks: 2, points: 25 },
            added: { tasks: 0, points: 0 },
            removed: { tasks: 0, points: 0 },
            completed: { tasks: 1, points: 5 },
            carriedOver: { tasks: 1, points: 20 },
            completionPercent: { tasks: 50, points: 20 },
        };
        assert.deepEqual(sprintCompletion(report), {
            percent: "20%",
            text: "of the planned work got done",
            detail: "5 of 25 points · 1 of 2 tasks",
        });
        assert.deepEqual(
            sprintOutcomeParts(report).map(({ key, value, detail }) => ({ key, value, detail })),
            [
                { key: "done", value: 5, detail: "5 pts · 1 task" },
                { key: "carriedOver", value: 20, detail: "20 pts · 1 task didn't make it" },
            ],
        );
        assert.equal(sprintScopeText(report), "The plan held: nothing was added or removed during the sprint.");
        assert.equal(
            sprintScopeText({ added: { tasks: 1, points: 3 }, removed: { tasks: 2, points: 1 } }),
            "The plan changed: 1 task (3 pts) added and 2 tasks (1 pt) removed after the start.",
        );
        assert.deepEqual(goalAchievedMeta("PARTIALLY"), { label: "Partly met", tone: "warning.main" });
    });

    it("counts tasks when there are no points, says so while live, and shows – without saved numbers", () => {
        const live = {
            live: true,
            committed: { tasks: 4, points: 0 },
            completed: { tasks: 1, points: 0 },
            notDone: { tasks: 3, points: 0 },
            completionPercent: { tasks: 25, points: null },
        };
        assert.equal(sprintCompletion(live).percent, "25%");
        assert.equal(sprintCompletion(live).text, "of the planned work is done so far");
        const parts = sprintOutcomeParts(live);
        assert.deepEqual(parts.map((part) => [part.key, part.value]), [["done", 1], ["notDone", 3]]);
        assert.equal(parts[1].detail, "0 pts · 3 tasks still open");

        const jira = { live: false, committed: null, completed: null, carriedOver: null, completionPercent: null };
        assert.deepEqual(sprintCompletion(jira), { percent: "–", text: "of the planned work got done", detail: "" });
        assert.deepEqual(sprintOutcomeParts(jira), []);
        assert.equal(sprintScopeText({}), "");
    });

    it("builds the task tabs: every task once in All with its outcome, added ones marked", () => {
        const item = (taskId, points = 1) => ({ taskId, key: `T-${taskId}`, title: `Task ${taskId}`, points, deleted: false });
        const tabs = sprintTaskTabs({
            live: false,
            tasks: {
                completed: [item(5, 5), item(9, 3)],
                carriedOver: [item(4, 20)],
                removed: [item(7, 2)],
                addedAfterStart: [item(9, 3)],
                notDone: null,
            },
        });
        assert.deepEqual(tabs.map((tab) => [tab.id, tab.items.length]), [
            ["all", 4], ["completed", 2], ["carriedOver", 1], ["removed", 1], ["added", 1],
        ]);
        assert.deepEqual(tabs[0].items.map((row) => [row.taskId, row.outcome, row.added]), [
            [4, "carriedOver", false], [5, "completed", false], [7, "removed", false], [9, "completed", true],
        ]);
        assert.equal(tabs[4].items[0].outcome, "completed");
        assert.deepEqual(sprintTaskTotals(tabs[0].items), { count: "4 tasks", points: "30 pts" });
        assert.deepEqual(sprintTaskTotals([{ points: null }]), { count: "1 task", points: "0 pts" });

        const liveTabs = sprintTaskTabs({ live: true, tasks: { completed: [], notDone: [item(1)], removed: [], addedAfterStart: [] } });
        assert.deepEqual(liveTabs.map((tab) => tab.label), ["All", "Done", "Not done yet", "Removed", "Added after start"]);
        assert.equal(liveTabs[0].items[0].outcome, "notDone");
    });
});

describe("workloadHistory helpers", () => {
    it("snaps dates to Monday and Sunday", () => {
        assert.equal(mondayOfWeek("2026-12-09"), "2026-12-07"); // Wed -> Mon
        assert.equal(sundayOfWeek("2026-12-09"), "2026-12-13"); // Wed -> Sun
    });

    it("rejects future weeks and ranges over 26 weeks (AC 27)", () => {
        const today = "2026-12-08"; // week is 2026-12-07 .. 2026-12-13
        assert.equal(validateWorkloadHistoryRange({ from: "2026-12-07", to: "2026-12-13" }, today), "");
        assert.equal(
            validateWorkloadHistoryRange({ from: "2026-12-07", to: "2026-12-14" }, today),
            "Future weeks cannot be chosen.",
        );
        assert.equal(
            validateWorkloadHistoryRange({ from: "2026-06-01", to: "2026-12-06" }, today),
            "The range cannot exceed 26 weeks.",
        );
    });

    const person = {
        userId: 7,
        name: "Damir",
        currentMember: true,
        averageWeekly: 16,
        overallocatedWeeks: 1,
        highest: { total: 110, start: "2026-10-12", end: "2026-10-18" },
        weeks: [{ start: "2026-10-12", end: "2026-10-18", total: 110, level: "OVERALLOCATED" }],
    };
    const idle = { ...person, averageWeekly: 0, overallocatedWeeks: 0, highest: { total: 0 } };

    it("says a person's average, weeks over and highest week (AC 25)", () => {
        assert.equal(historyPersonText(person), "16% average · 1 week over");
        assert.equal(historyPersonText({ ...person, overallocatedWeeks: 3 }), "16% average · 3 weeks over");
        assert.equal(historyPersonText({ ...person, overallocatedWeeks: 0 }), "16% average");
        assert.equal(historyPersonText(idle), "");
        assert.equal(highestWeekText(person), "Highest week: 110% (12 Oct – 18 Oct)");
        assert.equal(highestWeekText(idle), "");
    });

    it("heads the team's history with the people over 100%, one's own with their average (AC 24, 26)", () => {
        const team = (overallocatedPeople) => historyHeadline({ scope: "ALL", overallocatedPeople, people: [person] });
        assert.deepEqual(team(1), { value: "1", text: "person over 100% in at least one week", detail: "", over: true });
        assert.equal(team(3).text, "people over 100% in at least one week");
        assert.deepEqual(team(0), { value: "", text: "No one went over 100% in these weeks", detail: "", over: false });
        assert.deepEqual(historyHeadline({ scope: "OWN", overallocatedPeople: null, people: [person] }), {
            value: "16%",
            text: "of full time on average",
            detail: "1 week over 100% · Highest week: 110% (12 Oct – 18 Oct)",
            over: false,
        });
        assert.equal(historyHeadline({ scope: "OWN", overallocatedPeople: null, people: [idle] }).detail, "");
    });

    it("knows which length the url's dates are", () => {
        const today = "2026-12-14";
        assert.equal(workloadHistoryPreset({}, today), 8);
        assert.equal(workloadHistoryPreset(presetWorkloadHistoryRange(12, today), today), 12);
        assert.equal(workloadHistoryPreset(presetWorkloadHistoryRange(26, today), today), 26);
        assert.equal(workloadHistoryPreset({ from: "2026-11-02", to: "2026-11-15" }, today), null);
        assert.equal(workloadHistoryPreset({ from: "2026-11-02", to: "2026-11-15" }, undefined), null);
    });

    it("gives the Workload table a person's weeks as buckets", () => {
        const table = historyTable({ scope: "ALL", today: "2026-12-14", people: [person, { ...idle, currentMember: false }] });
        assert.equal(table.granularity, "week");
        assert.equal(table.people[0].buckets, person.weeks);
        assert.deepEqual(table.people.map((p) => p.former), [false, true]);
    });
});
describe("Progress report bar charts", () => {
    it("breakdownBars puts every row on the card's scale and fills it as far as it's done", () => {
        const bars = breakdownBars([
            { key: "a", totalTasks: 20, doneTasks: 5 },
            { key: "b", totalTasks: 10, doneTasks: 10 },
            { key: "c", totalTasks: 0, doneTasks: 0 },
        ]);
        assert.deepEqual(
            bars.map(({ key, widthPercent, donePercent: done }) => ({ key, widthPercent, done })),
            [
                { key: "a", widthPercent: 100, done: 25 },
                { key: "b", widthPercent: 50, done: 100 },
                { key: "c", widthPercent: 0, done: 0 },
            ],
        );
        assert.deepEqual(breakdownBars([]), []);
    });

    it("the chart choice defaults to donuts, persists, and survives broken storage", () => {
        const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
        const saved = new Map();
        const setStorage = (value) => Object.defineProperty(globalThis, "localStorage", { value, configurable: true });
        try {
            setStorage({ getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) });
            assert.equal(loadProgressChart(), "donut");
            saveProgressChart("bars");
            assert.equal(loadProgressChart(), "bars");
            saved.set("sprintory.progressChart", "pie");
            assert.equal(loadProgressChart(), "donut");
            setStorage(undefined);
            assert.doesNotThrow(() => saveProgressChart("bars"));
            assert.equal(loadProgressChart(), "donut");
        } finally {
            if (original) Object.defineProperty(globalThis, "localStorage", original);
            else delete globalThis.localStorage;
        }
    });
});
