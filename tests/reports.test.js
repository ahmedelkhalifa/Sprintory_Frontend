import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    progressRiskLinks,
    progressSummaryText,
    validateProgressRange,
} from "../src/utils/progressReport.js";
import {
    buildSprintSelectorOptions,
    defaultSprintReportId,
    sprintMetricRows,
} from "../src/utils/sprintReport.js";
import {
    formatHighestWeek,
    mondayOfWeek,
    overallocatedTeamText,
    sundayOfWeek,
    validateWorkloadHistoryRange,
} from "../src/utils/workloadHistory.js";

describe("progressReport helpers", () => {
    it("validates trend date ranges up to 366 days", () => {
        assert.equal(validateProgressRange({ from: "", to: "" }), "");
        assert.equal(validateProgressRange({ from: "2026-11-08", to: "" }), "Provide both from and to, or neither.");
        assert.equal(validateProgressRange({ from: "2026-12-08", to: "2026-12-01" }), "'from' must not be after 'to'.");
        assert.equal(validateProgressRange({ from: "2025-01-01", to: "2026-01-05" }), "The date range cannot exceed 366 days.");
        assert.equal(validateProgressRange({ from: "2026-11-08", to: "2026-12-07" }), "");
    });

    it("formats summary in points or tasks basis (AC 7, AC 8)", () => {
        const byPoints = progressSummaryText({
            totalTasks: 20,
            doneTasks: 8,
            totalPoints: 50,
            donePoints: 20,
            percentBasis: "POINTS",
            percentComplete: 40,
        });
        assert.equal(byPoints.headline, "20 / 50 points (40%)");
        assert.equal(byPoints.subline, "8 / 20 tasks");

        const byTasks = progressSummaryText({
            totalTasks: 10,
            doneTasks: 3,
            totalPoints: 0,
            donePoints: 0,
            percentBasis: "TASKS",
            percentComplete: 30,
        });
        assert.equal(byTasks.headline, "3 / 10 tasks (30%)");
        assert.equal(byTasks.subline, "0 / 0 points");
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
    });

    it("formats metric rows for ended and active sprints including null Jira values", () => {
        const endedRows = sprintMetricRows({
            live: false,
            committed: { tasks: 10, points: 26 },
            added: { tasks: 1, points: 3 },
            removed: { tasks: 1, points: 2 },
            completed: { tasks: 8, points: 20 },
            carriedOver: { tasks: 2, points: 7 },
            completionPercent: { tasks: 80, points: 77 },
        });
        assert.equal(endedRows.find((r) => r.key === "carriedOver")?.points, "7 pts");
        assert.equal(endedRows.find((r) => r.key === "completionPercent")?.points, "77%");

        const jiraRows = sprintMetricRows({
            live: false,
            committed: null,
            added: { tasks: 0, points: 0 },
            removed: { tasks: 0, points: 0 },
            completed: null,
            carriedOver: null,
            completionPercent: null,
        });
        assert.equal(jiraRows.find((r) => r.key === "committed")?.points, "–");
        assert.equal(jiraRows.find((r) => r.key === "completionPercent")?.points, "–");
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

    it("formats team line and highest week labels (AC 25)", () => {
        assert.equal(overallocatedTeamText(1), "1 person was overallocated in at least one week.");
        assert.equal(overallocatedTeamText(3), "3 people were overallocated in at least one week.");
        assert.equal(
            formatHighestWeek({ total: 110, start: "2026-10-12", end: "2026-10-18" }),
            "110% (12 Oct – 18 Oct)",
        );
    });
});