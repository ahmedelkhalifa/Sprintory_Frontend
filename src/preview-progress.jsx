// TEMP preview, never committed
import { createRoot } from "react-dom/client";
import { CssBaseline, ThemeProvider, Box } from "@mui/material";
import { MemoryRouter } from "react-router-dom";
import { createAppTheme } from "./theme/theme";
import api from "./api/client";
import ProgressView from "./components/reports/ProgressView";

const q = new URLSearchParams(window.location.search);
const mode = q.get("mode") ?? "light";
const width = q.get("w");
const none = q.get("v") === "none";

const m = (id, name, status, targetDate, done, total) => ({
    id, name, status, targetDate, progress: total ? { basis: "TASKS", doneTasks: done, totalTasks: total } : null,
});

const report = {
    from: "2026-11-13",
    to: "2026-12-12",
    summary: {
        totalTasks: 6, doneTasks: 2, inProgressTasks: 1, todoTasks: 3,
        totalPoints: 25, donePoints: 5, inProgressPoints: 8, todoPoints: 12,
        percentComplete: 20, percentBasis: "POINTS", unestimatedTasks: 1,
    },
    risks: none ? { overdueTasks: 0, blockedTasks: 0, scheduleConflicts: 0 } : { overdueTasks: 3, blockedTasks: 0, scheduleConflicts: 1 },
    byType: [{ type: "STORY", doneTasks: 1, totalTasks: 4 }, { type: "BUG", doneTasks: 1, totalTasks: 2 }],
    byPriority: [{ priority: "HIGH", doneTasks: 1, totalTasks: 3 }, { priority: "MEDIUM", doneTasks: 1, totalTasks: 3 }],
    byAssignee: [
        { userId: 2, name: "mobeen been", doneTasks: 2, totalTasks: 4, donePoints: 5, totalPoints: 15 },
        { userId: null, name: "Unassigned", doneTasks: 0, totalTasks: 2, donePoints: 0, totalPoints: 10 },
    ],
    milestones: [
        m(1, "Alpha", "REACHED", "2026-11-20", 4, 4),
        m(2, "Design sign-off", "REACHED", "2026-11-25", 3, 3),
        m(3, "Payments integration with the bank's new API", "OVERDUE", "2026-12-08", 2, 5),
        m(4, "Beta release", "UPCOMING", "2026-12-20", 1, 3),
        m(5, "Security review", "OVERDUE", "2026-12-01", 0, 2),
        m(6, "Docs", "UPCOMING", "2027-01-10", 0, 2),
        m(7, "Load test", "UPCOMING", "2026-12-28", 1, 4),
        m(8, "Launch", "UPCOMING", "2027-01-20", 0, 6),
        m(9, "Store listing", "EMPTY", "2027-01-15", 0, 0),
        m(10, "Kickoff", "REACHED", "2026-11-10", 2, 2),
    ],
    trend: [
        { start: "2026-11-16", created: 3, completed: 1 },
        { start: "2026-11-23", created: 2, completed: 2 },
        { start: "2026-11-30", created: 1, completed: 0 },
        { start: "2026-12-07", created: 0, completed: 1 },
    ],
};

api.defaults.adapter = async (config) => {
    const url = config.url ?? "";
    let data = [];
    if (url.includes("/reports/progress")) data = report;
    else if (url.includes("/sprints/history")) data = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };
    else if (url.includes("/milestones")) data = { milestones: [{ id: 1, name: "Beta" }] };
    return { data, status: 200, statusText: "OK", headers: {}, config };
};

const workspace = { id: 1, slug: "demo", name: "Demo" };
const project = { id: 7, workspaceId: 1, template: "SCRUM", name: "Demo", key: "TES", permissions: ["VIEW_WORK"] };

createRoot(document.getElementById("root")).render(
    <ThemeProvider theme={createAppTheme(mode)}>
        <CssBaseline />
        <MemoryRouter initialEntries={["/"]}>
            <Box sx={{ bgcolor: "background.paper", minHeight: "100vh", p: { xs: 2, sm: 4 }, width: width ? `${width}px` : "auto" }}>
                <ProgressView workspace={workspace} project={project} projectId={7} title="Progress" />
            </Box>
        </MemoryRouter>
    </ThemeProvider>,
);
