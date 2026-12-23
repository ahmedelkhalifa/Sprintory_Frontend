# Sprintory frontend documentation

The index for the frontend's documentation. It covers what the app does, how it is built, how it talks to the backend, and how to work on it.

**Sources of truth:**

- **The frontend source code** is the authority for frontend behaviour.
- **The [backend repository](https://github.com/ahmedelkhalifa/Sprintory_Backend/tree/main/docs)** is the authority for API contracts.
- These pages explain the code and link to the backend documents; they don't copy them.

## Start here

| If you are… | Read |
| --- | --- |
| New to the repository | [../README.md](../README.md), then [architecture.md](architecture.md), then [development-and-testing.md](development-and-testing.md) |
| Building a frontend feature | [architecture.md](architecture.md), [ui-and-design-system.md](ui-and-design-system.md), the feature's page below, [../CLAUDE.md](../CLAUDE.md) |
| Connecting frontend and backend | [api-integration.md](api-integration.md), [authentication.md](authentication.md), [configuration-and-deployment.md](configuration-and-deployment.md) |
| Investigating how something works | the feature page: it lists routes, components, hooks, API modules, backend documents, permissions, states, tests and limitations |
| An AI coding agent | [../CLAUDE.md](../CLAUDE.md) first (rules and pitfalls), then the pages here for detail |

## Core documents

| Document | What it covers |
| --- | --- |
| [architecture.md](architecture.md) | startup and providers, routing and the route map, access guards, state management, window events, source layout, shared hooks, real-time |
| [authentication.md](authentication.md) | registration, email verification, login, password reset, Google sign-in, invitations, cookies, the refresh interceptor, protected routes |
| [api-integration.md](api-integration.md) | the axios client, API modules ↔ backend documents, errors and codes, pagination, files, real-time endpoints, routes the backend links to, compatibility |
| [ui-and-design-system.md](ui-and-design-system.md) | MUI and the theme, light and dark, typography, shape, layout, responsive rules, motion, dialogs, snackbars, forms, rich text, icons, accessibility, shared components |
| [development-and-testing.md](development-and-testing.md) | requirements, scripts, ESLint, CI, unit tests and how to add one, manual checks, kinds of verification, contributor workflow |
| [configuration-and-deployment.md](configuration-and-deployment.md) | environment variables, Vite, build output, cookies and CORS, SPA routing on the host, static files and the landing page, what is known about deployment |

## Features

| Document | Features |
| --- | --- |
| [features/workspaces-and-teams.md](features/workspaces-and-teams.md) | workspaces, Home, members and workspace roles, invitations, teams |
| [features/projects-and-permissions.md](features/projects-and-permissions.md) | projects, the project page and tabs, project roles and permissions, project settings, the project charter |
| [features/task-management.md](features/task-management.md) | tasks and subtasks, the task page and windows, multiple assignees, the filter bar, rich text, comments, mentions, history, dependencies, delete and Undo, watching |
| [features/boards-and-sprints.md](features/boards-and-sprints.md) | Kanban and Scrum boards, columns and WIP limits, the backlog, sprint planning, completion and cancellation, the Sprints tab, retrospectives, real-time updates |
| [features/scheduling-and-time.md](features/scheduling-and-time.md) | the Timeline (Gantt) and task dates, milestones, time logging, time reporting, allocations, workload |
| [features/reporting-and-analytics.md](features/reporting-and-analytics.md) | the Reports tab (Progress, Sprint, Burndown, Velocity, Time, Workload history), exports, project health, the project lifecycle, closure and handover |
| [features/collaboration-and-notifications.md](features/collaboration-and-notifications.md) | project chat and channels, workspace Chats, notifications and preferences, mentions, the audit log, universal search |
| [features/files-and-images.md](features/files-and-images.md) | task attachments, the project Files tab, avatars and logos |
| [features/integrations.md](features/integrations.md) | GitHub, Slack, iCal calendar feeds, the Jira import |
| [features/assistant-and-ai.md](features/assistant-and-ai.md) | Rin: insights, suggested priorities, delay risks and bottlenecks, the chat, summaries, proposals, Ask Rin, the workspace AI settings |

The public landing page, the app shell and navigation, and the shared components are described in [ui-and-design-system.md](ui-and-design-system.md) and [configuration-and-deployment.md](configuration-and-deployment.md#6-static-assets-and-the-landing-page).

## Status words

Each feature page has a **Status** line. It uses these words:

| Word | Meaning |
| --- | --- |
| **Implemented** | The frontend is in `main`, and the backend endpoints it uses are in backend `main` (checked on 23 Dec 2026). Helper logic has unit tests where the page says so. |
| **Checked against a stand-in** | When it was built, it was checked against a mock or a temporary backend, and no check against the real backend is recorded. |
| **Partial** | Part of the backend contract or of the requirement is not used in the frontend. The page lists what is missing. |
| **Waiting for backend** | The frontend needs a field or endpoint that the backend does not have yet. |
| **Not implemented** | Nothing in the frontend yet. |

"Implemented" does **not** mean "checked in a browser". This repository has no end-to-end tests. Browser checks are manual, and a page mentions one only where it is recorded. See [development-and-testing.md §7](development-and-testing.md#7-kinds-of-verification).

## Known gaps across the app

These are collected from the feature pages:

| Gap | Kind | Page |
| --- | --- | --- |
| No UI to remove a workspace member or leave a workspace (the backend supports both) | not implemented | [workspaces-and-teams](features/workspaces-and-teams.md#4-known-limitations) |
| A failed Google sign-in shows no message (`?error=` is ignored) | not implemented | [authentication](authentication.md#34-google-sign-in) |
| A description's mention names can be stale; the task response has no `mentions` list | waiting for backend | [task-management](features/task-management.md#10-known-limitations) |
| Deleted tasks can be restored only from the Undo snackbar | waiting for backend | [task-management](features/task-management.md#10-known-limitations) |
| No full notifications page and no workspace filter; no Watch toggle on subtasks | not implemented | [collaboration-and-notifications](features/collaboration-and-notifications.md#6-known-limitations) |
| Performance targets (time reports, workload, health) not measured | not verified | [scheduling-and-time](features/scheduling-and-time.md#7-known-limitations), [reporting-and-analytics](features/reporting-and-analytics.md#8-known-limitations) |
| Slack and GitHub not checked against the real providers; Slack needs https | not verified | [integrations](features/integrations.md#6-known-limitations) |
| No real LLM provider check recorded; answers are not streamed | not verified | [assistant-and-ai](features/assistant-and-ai.md#7-status-and-limitations) |
| No time-tracking timer; workload counts allocations only | partial | [scheduling-and-time](features/scheduling-and-time.md#7-known-limitations) |
| No component, browser or end-to-end tests | testing | [development-and-testing](development-and-testing.md#5-unit-tests) |
| One 2.7 MB JavaScript bundle, no code splitting | performance | [configuration-and-deployment](configuration-and-deployment.md#3-build-output) |

## Archive

[archive/](archive/README.md) holds the old `dev-docs/` notes on the backend contracts, unchanged, for history. **They are not maintained**, and some of their statuses are out of date.

## Keeping these documents current

- **Change the documents with the code.** When a feature changes, update its page in the same PR: routes, components, permissions, states and limitations.
- **Link, don't copy.** For a contract, link the backend document instead of copying it.
- **New features.** Add a new feature to the matching feature page. Create a new page only when no existing page fits, and add it to this index.
- **Status words.** Keep the status line honest: use the words above, and say what was not verified.
