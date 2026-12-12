// TEMP preview, never committed
import { createRoot } from "react-dom/client";
import { CssBaseline, ThemeProvider, Box } from "@mui/material";
import { MemoryRouter } from "react-router-dom";
import { createAppTheme } from "./theme/theme";
import api from "./api/client";
import SprintView from "./components/reports/SprintView";

const q = new URLSearchParams(window.location.search);
const mode = q.get("mode") ?? "light";
const width = q.get("w");
const variant = q.get("v") ?? "design";

const designReport = {
    sprint: {
        id: 42, projectId: 7, name: "TEST", status: "COMPLETED",
        startDate: "2026-12-11", endDate: "2026-12-24", endedOn: "2026-12-11",
        goal: "UI", goalAchieved: "PARTIALLY", goalNote: "The main screens are done, but the risk view still needs work.",
        cancelReason: null,
    },
    live: false,
    today: "2026-12-12",
    committed: { tasks: 2, points: 25 },
    added: { tasks: 0, points: 0 },
    removed: { tasks: 0, points: 0 },
    completed: { tasks: 1, points: 5 },
    carriedOver: { tasks: 1, points: 20 },
    notDone: null,
    completionPercent: { tasks: 50, points: 20 },
    unestimatedTasks: 0,
    tasks: {
        completed: [{ taskId: 505, key: "TES-5", title: "SPIDER MAN", points: 5, assignee: { id: 2, name: "mobeen been" }, deleted: false }],
        carriedOver: [{ taskId: 504, key: "TES-4", title: "UI RISK", points: 20, assignee: null, deleted: false }],
        removed: [],
        addedAfterStart: [],
        notDone: null,
    },
};

const liveReport = {
    ...designReport,
    sprint: { ...designReport.sprint, id: 43, name: "MOB Sprint 5", status: "ACTIVE", startDate: "2026-12-07", endDate: "2026-12-18", endedOn: null, goalAchieved: null, goalNote: null, goal: "Users can reset their password from the login page" },
    live: true,
    committed: { tasks: 6, points: 21 },
    added: { tasks: 1, points: 3 },
    removed: { tasks: 1, points: 2 },
    completed: { tasks: 2, points: 8 },
    carriedOver: null,
    notDone: { tasks: 4, points: 16 },
    completionPercent: { tasks: 33, points: 38 },
    unestimatedTasks: 1,
    tasks: {
        completed: [
            { taskId: 601, key: "MOB-41", title: "Reset link email", points: 5, assignee: { id: 7, name: "Damir Gabaidullin" }, deleted: false },
            { taskId: 606, key: "MOB-46", title: "Password rules on the reset form", points: 3, assignee: { id: 2, name: "mobeen been" }, deleted: false },
        ],
        notDone: [
            { taskId: 602, key: "MOB-42", title: "Reset page with a very long title that has to wrap onto a second line on phones", points: 8, assignee: { id: 3, name: "Lina Haddad" }, deleted: false },
            { taskId: 603, key: "MOB-43", title: "Expire old links", points: null, assignee: null, deleted: false },
            { taskId: 604, key: "MOB-44", title: "Audit log entry", points: 5, assignee: { id: 7, name: "Damir Gabaidullin" }, deleted: true },
            { taskId: 607, key: "MOB-47", title: "Email template", points: 3, assignee: null, deleted: false },
        ],
        removed: [{ taskId: 605, key: "MOB-45", title: "SMS reset", points: 2, assignee: null, deleted: false }],
        addedAfterStart: [{ taskId: 607, key: "MOB-47", title: "Email template", points: 3, assignee: null, deleted: false }],
        carriedOver: null,
    },
};

const report = variant === "live" ? liveReport : designReport;

api.defaults.adapter = async (config) => {
    const url = config.url ?? "";
    let data = [];
    if (url.includes("/report")) data = report;
    else if (url.includes("/sprints/history")) {
        data = {
            content: [
                { id: 42, name: "TEST", status: "COMPLETED", startDate: "2026-12-11", endDate: "2026-12-24" },
                { id: 41, name: "MOB Sprint 3", status: "COMPLETED", startDate: "2026-11-23", endDate: "2026-12-04" },
                { id: 40, name: "MOB Sprint 2", status: "CANCELLED", startDate: "2026-11-09", endDate: "2026-11-20" },
            ],
            page: 0, size: 20, totalElements: 3, totalPages: 1,
        };
    } else if (url.includes("/sprints")) {
        data = variant === "live" ? [{ id: 43, name: "MOB Sprint 5", status: "ACTIVE", startDate: "2026-12-07", endDate: "2026-12-18" }] : [];
    }
    return { data, status: 200, statusText: "OK", headers: {}, config };
};

const workspace = { id: 1, slug: "demo", name: "Demo" };
const project = { id: 7, workspaceId: 1, template: "SCRUM", name: "Demo", key: "TES", permissions: ["VIEW_WORK"] };
const initial = variant === "live" ? "/?sprintId=43" : "/";

createRoot(document.getElementById("root")).render(
    <ThemeProvider theme={createAppTheme(mode)}>
        <CssBaseline />
        <MemoryRouter initialEntries={[initial]}>
            <Box sx={{ bgcolor: "background.paper", minHeight: "100vh", p: { xs: 2, sm: 6 }, pt: { sm: "30px" }, width: width ? `${width}px` : "auto" }}>
                <SprintView workspace={workspace} project={project} projectId={7} title="Sprint" />
            </Box>
        </MemoryRouter>
    </ThemeProvider>,
);
