# What Sprintory is

A plain-language introduction for anyone, developer or not. It explains what Sprintory does and the few ideas everything else is built on. The [documentation index](README.md) goes into detail.

## In one paragraph

Sprintory is a web app where a software team plans and tracks its work, in the spirit of Jira. A team creates a project, fills it with tasks, moves the tasks across a board as the work progresses, and sees reports on how the project is going. The app follows the rules of the method a team picks, Scrum or Kanban. An assistant called **Rin** points out risks and suggests changes, but only a person can make a change.

## The core ideas

```text
Workspace ── people, teams
  └── Project (Scrum or Kanban)
        ├── Board and backlog ── Tasks ── Subtasks
        ├── Sprints (Scrum only)
        ├── Milestones, timeline, time, reports
        └── Chat, files, integrations, Rin
```

### Workspace

The space of one organisation. It has its own members, invited by email, and **teams** that group them. A person can belong to several workspaces. A workspace has admins and members.

### Project

The work of one product or goal. When a project is created, it gets a **template**:

- **Scrum:** work is done in fixed periods called **sprints**, each with a goal. After a sprint, the team holds a **retrospective** to agree what to improve.
- **Kanban:** work flows continuously, and each column can have a **WIP limit**, the most tasks it should hold at once.

A project also has a **charter**: its goals, scope and stakeholders. When the work is over, it is **completed** or **archived**. It then becomes read-only, and a handover package can be downloaded.

### Board and backlog

- The **board** has columns, such as To do, In progress and Done. Moving a task to another column changes its status. Everyone sees the change at once, without reloading.
- The **backlog** is the ordered list of work that is not yet in a sprint. In Scrum, planning a sprint means moving tasks from the backlog into it.

### Task

One piece of work. A task has:

- a type: story, task or bug;
- a priority and an estimate in points;
- one or more people assigned to it;
- dates and a description.

A task can have **subtasks**, **comments** with @mentions, **files**, a **history** of every change, and **dependencies**: one task can block another.

### Roles

Every person in a project has one or more roles. Each role allows certain actions:

| Role | Mainly does |
| --- | --- |
| Project Manager | runs the project: settings, people, columns, integrations, closing |
| Product Owner (Scrum) | decides the order of the backlog and the milestones |
| Scrum Master (Scrum) | plans, starts and ends sprints |
| Member | works on tasks, comments, logs time |
| Viewer | can only look |

A person sees only the projects they belong to. Buttons for actions a person may not take are hidden. The server also checks every action, so hiding a button is only a convenience.

### Planning and progress

- **Milestones:** important dates, with the tasks that lead to them.
- **Timeline:** a Gantt chart of tasks over time.
- **Time logging:** people record the hours they worked.
- **Allocations and workload:** how much of each person's time goes to the project, and a warning when someone has too much.
- **Reports:** progress, sprint, burndown and velocity charts, time and workload. They can be exported as PDF or CSV.
- **Health label:** Healthy, Needs attention or At risk.

### Working together

- **Chat** with channels in each project.
- **Notifications** in the app and by email.
- **Search** across the workspace.
- **Audit log** of important actions, for workspace admins.
- **Integrations:**
  - GitHub, which links code changes to tasks;
  - Slack, which posts project news;
  - calendar feeds;
  - a one-time import from Jira.

### Rin, the assistant

Rin reads the project the way the person asking can see it. It can:

- suggest which tasks to do first;
- warn about tasks, sprints or milestones likely to be late;
- point out bottlenecks, such as an overloaded person or a stuck column;
- explain every suggestion: **Why?** shows what led to it;
- answer questions in a chat and write progress summaries;
- propose changes, such as new tasks, a planned sprint or a reassignment.

**Rin never changes anything by itself.** A proposal shows what would change. Only when a person presses **Apply** does the change happen, and it is marked "via Rin".

## How the app is built, in short

Sprintory has two parts:

- **This repository**, the part that runs in the browser.
- **A server** ([Sprintory_Backend](https://github.com/ahmedelkhalifa/Sprintory_Backend)) that stores the data, checks every permission and does all the calculations.

The browser part only shows what the server sends and asks the server to make changes. For the technical picture, read [architecture.md](architecture.md).
