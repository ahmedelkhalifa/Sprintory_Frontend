# Sprintory Frontend

Sprintory is a project management platform for agile teams, in the spirit of Jira and Asana. This repository is its **web frontend**, a React single-page app. The API is a separate Spring Boot application in [Sprintory_Backend](https://github.com/ahmedelkhalifa/Sprintory_Backend).

## What it does

- **Workspaces and teams.** Workspaces with members, invitations, roles and teams.
- **Projects.** Scrum and Kanban templates, project roles and permissions, settings, a project charter, and a lifecycle with complete, archive and handover.
- **Tasks.** Subtasks, several assignees, rich text with @mentions, comments, history, dependencies and attachments.
- **Boards and sprints.** Boards with WIP limits, a backlog, sprint planning and completion, and retrospectives. The Board and Backlog update live.
- **Planning.** A Timeline (Gantt), milestones, time logging and time reports, allocations and workload.
- **Reports.** Progress, sprint, burndown, velocity, time and workload history, exported as PDF or CSV, plus a project health label.
- **Collaboration.** Project chat with channels, notifications with a live count, a workspace audit log and universal search.
- **Integrations.** GitHub, Slack, iCal feeds and a one-time Jira import.
- **Rin, the AI assistant.** Prioritised insights, chat, progress summaries, and proposals that change data only after you apply them.

## Technology

| Area | Library |
| --- | --- |
| UI | React 19, plain JavaScript (`.jsx`) |
| Build | Vite 8 |
| Components and styling | MUI 9 with Emotion; MUI icons, react-icons |
| Routing | React Router 7 (`BrowserRouter` / `<Routes>`) |
| HTTP | axios, cookie authentication |
| Drag and drop | @dnd-kit |
| Rich text | TipTap 3 |
| Charts | Recharts |
| Chat | @stomp/stompjs (STOMP over WebSocket) |
| Live updates | Server-Sent Events (`EventSource`) |
| Checks | ESLint 10, Node's built-in test runner |

## Repository layout

```text
src/
  main.jsx, App.jsx    entry point, providers, routes
  api/                 axios client + one <area>Api.js per backend area
  context/             auth, workspaces, colour mode, undo-delete providers
  hooks/               shared hooks (data loading, real-time, layout)
  pages/<area>/        route-level components
  components/<area>/   feature components; general/ for shared pieces
  utils/               pure helpers (unit-tested)
  constants/           fixed values
  theme/               MUI theme, layout sizes, motion
public/welcome/        static landing page
tests/                 node --test unit tests
docs/                  documentation (start at docs/README.md)
```

## Prerequisites

- Node.js 24 (as in CI; Node 22 also works) and npm.
- The [backend](https://github.com/ahmedelkhalifa/Sprintory_Backend) running locally, for almost every screen. It needs Java 17 and PostgreSQL, and Mailpit for emails. See its README and `CLAUDE.md`.

## Configuration

```bash
cp .env.example .env
```

| Variable | Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8080/api/v1` | Backend base URL **including** `/api/v1` |
| `VITE_ENABLE_JIRA_IMPORT` | `false` | Shows Settings → Import from Jira (migration windows only) |
| `VITE_SKIP_AUTH` | unset | Local development without a backend: a fake user (put it in `.env.local`; never deploy it) |

The dev server must run on `http://localhost:5173`, the backend's default `FRONTEND_URL`. Otherwise CORS and the auth cookies fail. Details: [docs/configuration-and-deployment.md](docs/configuration-and-deployment.md).

## Install and run

```bash
npm ci
npm run dev
```

Open http://localhost:5173. A signed-out visitor at `/` gets the landing page; sign in or register from there.

## Checks

```bash
npm run lint      # ESLint
npm test          # unit tests for src/utils (node --test)
npm run build     # production build into dist/
npm run preview   # serve dist/ locally
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, tests and build on Node 24 for every pull request into `main`.

The unit tests cover pure helpers only. **There are no component, browser or end-to-end tests**, so check screens by hand against the real backend. See [docs/development-and-testing.md](docs/development-and-testing.md).

## Production build

`npm run build` writes a static site to `dist/`. Set `VITE_API_URL` at build time, and serve `index.html` for every unknown path (the app uses browser history routing). Serve the frontend on the same site as the API, for example `app.<domain>` and `api.<domain>`, because the cookies are `SameSite=Lax`. See [docs/configuration-and-deployment.md](docs/configuration-and-deployment.md).

## Documentation

| | |
| --- | --- |
| [docs/overview.md](docs/overview.md) | **Start here:** what Sprintory is and its core ideas, in plain language |
| [docs/README.md](docs/README.md) | Documentation index |
| [docs/architecture.md](docs/architecture.md) | Providers, routing, guards, state, real-time |
| [docs/authentication.md](docs/authentication.md) | Sign-up, sign-in, sessions, invitations |
| [docs/api-integration.md](docs/api-integration.md) | Client, API modules, errors, files |
| [docs/ui-and-design-system.md](docs/ui-and-design-system.md) | Theme, layout, motion, patterns |
| [docs/development-and-testing.md](docs/development-and-testing.md) | Workflow, CI, tests |
| [docs/configuration-and-deployment.md](docs/configuration-and-deployment.md) | Environment, build, hosting |
| [docs/features/](docs/README.md#features) | One page per feature area |
| [CLAUDE.md](CLAUDE.md) | Contributor and coding-agent guide: rules and pitfalls |
| [PRODUCT.md](PRODUCT.md) | Product and design direction notes |

## Contributing

- Work on a branch, never on `main`, and open a pull request into `main`.
- Write commits and PR texts in English.
- Keep lint, tests and the build green.
- Update the feature's page in `docs/` in the same PR.
