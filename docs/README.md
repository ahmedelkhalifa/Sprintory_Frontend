# Sprintory frontend documentation

The index for the frontend's documentation. It covers what the app does, how it is built, how it talks to the backend, and how to work on it.

**Sources of truth:**

- **The frontend source code** is the authority for frontend behaviour.
- **The [backend repository](https://github.com/ahmedelkhalifa/Sprintory_Backend/tree/main/docs)** is the authority for API contracts.
- These pages explain the code and link to the backend documents; they don't copy them.

## Start here

| If you are… | Read |
| --- | --- |
| New to Sprintory, or not a developer | [overview.md](overview.md): what Sprintory is and its core ideas, in plain language |
| New to the repository | [overview.md](overview.md), [../README.md](../README.md), then [architecture.md](architecture.md), then [development-and-testing.md](development-and-testing.md) |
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
| [development-and-testing.md](development-and-testing.md) | requirements, scripts, ESLint, CI, unit tests and how to add one, how to verify a change, contributor workflow |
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

## Archive

[archive/](archive/README.md) holds the old `dev-docs/` notes on the backend contracts, unchanged, for history. **They are not maintained.**

## Keeping these documents current

- **Change the documents with the code.** When a feature changes, update its page in the same PR: routes, components, permissions, states and limitations.
- **Link, don't copy.** For a contract, link the backend document instead of copying it.
- **New features.** Add a new feature to the matching feature page. Create a new page only when no existing page fits, and add it to this index.
