# Projects, roles, permissions, settings and the charter

**Requirements:** R03 roles, R04 access control, R06 projects and templates, R07 goals, scope and stakeholders, R08 charter, R30 completion and archiving. **Backend:** [projects-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/projects-docs.md), [roles-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/roles-docs.md), [project-charter-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-charter-docs.md), [project-lifecycle-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-lifecycle-docs.md).
**Related:** [boards-and-sprints.md](boards-and-sprints.md) · [reporting-and-analytics.md §7](reporting-and-analytics.md#7-project-lifecycle-closure-and-handover) (complete, archive, handover) · [integrations.md](integrations.md) (Settings → Integrations)

## 1. Projects list

| | |
| --- | --- |
| Routes | `/workspaces/:workspaceSlug/projects`; `/projects` redirects to the current workspace's list |
| Page | [ProjectsPage](../../src/pages/projects/ProjectsPage.jsx), [ProjectsRedirect](../../src/pages/projects/ProjectsRedirect.jsx) |
| Components | [ProjectsTable](../../src/components/projects/ProjectsTable.jsx), [ProjectStatusTabs](../../src/components/projects/ProjectStatusTabs.jsx), [CreateProjectDialog](../../src/components/projects/CreateProjectDialog.jsx), [TemplatePicker](../../src/components/projects/TemplatePicker.jsx), [ProjectAvatar](../../src/components/projects/ProjectAvatar.jsx) |
| Hooks | [usePagedList](../../src/hooks/usePagedList.js), [useProjectsOverview](../../src/hooks/useProjectsOverview.js) (count per tab), [useProjectsHealth](../../src/hooks/useProjectsHealth.js) (one batch request for the health labels), [useChatUnread](../../src/hooks/useChatUnread.js) |
| API | [projectsApi.js](../../src/api/projectsApi.js) |

- **Tabs.** All (active and completed) / Active / Completed / Archived, plus a "Show archived" switch (`showArchived`).
- **Creating a project** takes a name, a key, a template and an optional description:
  - the key is 2–10 letters or digits, unique in the workspace (`409 PROJECT_KEY_TAKEN`); `suggestProjectKey` proposes one from the name;
  - the template is `SCRUM` or `KANBAN`;
  - **the key and the template never change.**

## 2. The project page

| | |
| --- | --- |
| Route | `/workspaces/:workspaceSlug/projects/:projectId/…` |
| Layout | [ProjectPage](../../src/pages/projects/ProjectPage.jsx): header, tabs and dialogs stay mounted; only the `<Outlet />` changes |
| Tab routes | [ProjectTabPages.jsx](../../src/pages/projects/ProjectTabPages.jsx), which read the layout through `useProjectPage()` |
| Tabs | [tabList.js](../../src/components/projects/overview/tabList.js): Overview, Chat, Backlog (Scrum), Board, Timeline, Sprints (Scrum), Reports, Files, Settings |
| Header | [ProjectOverviewHeader](../../src/components/projects/overview/ProjectOverviewHeader.jsx), [ProjectTabs](../../src/components/projects/overview/ProjectTabs.jsx), [ProjectActionsMenu](../../src/components/projects/ProjectActionsMenu.jsx), [ProjectStateBanner](../../src/components/projects/ProjectStateBanner.jsx), [ProjectDialogs](../../src/components/projects/ProjectDialogs.jsx) |
| Guard | `ProjectAccessGuard` loads the project; pages read it with `useProjectAccess()` |

### How it works

- **Header.** A workspace / Projects breadcrumb, then one compact row:
  - the name (the page's h1, 22px semibold) with key · template · "Created 3 months ago";
  - the members' faces (a link to People and access) with a dashed Invite button;
  - Create task (`EDIT_TASKS`);
  - one ⋯ menu: Invite, Plan sprint (Scrum), Upload file, the lifecycle actions, Closure summary (completed projects), People and access, and all settings.
- **Adding a tab or page.**
  - A new tab needs an entry in `tabList.js` and a route in [App.jsx](../../src/App.jsx).
  - A page that is not a tab (`allocations`, `workload`, `closure`, `assistant`) goes into `OVERVIEW_PAGES` and keeps Overview selected.
  - Unknown tabs, and Scrum-only tabs in a Kanban project, redirect to Overview.
- **Overview.** It shows:
  - the description and the charter (§6), the milestones and the task counts ([ProjectStats](../../src/components/projects/overview/ProjectStats.jsx): the board's project-wide column counts by category, `boardSummary`);
  - in the side column: Project health, the Assistant card, Team capacity and the members.
- **After a header action.** Creating a task from the header bumps `taskVersion`, and an open Backlog or Board reloads.

## 3. Roles and permissions

### Roles

| Template | Roles |
| --- | --- |
| Scrum | Project Manager, Product Owner, Scrum Master, Member (shown as "Developer"), Viewer |
| Kanban | Project Manager, Member, Viewer |

A person can hold several roles. Viewer cannot be combined with any other role (`400 INVALID_PROJECT_ROLES`). Role lists, labels and descriptions are in [constants/projects.js](../../src/constants/projects.js). Toggling and validation are in [utils/project.js](../../src/utils/project.js): `toggleProjectRole`, `validateProjectRoles`, `projectRoleLabel`.

### Permissions in the UI

**Show or hide a control with `can(project, permission)`**, using the caller's `permissions` array on the project response. **Never check role names.**

The backend computes the array from the caller's roles and workspace role. These are the permissions the frontend knows (`PERMISSIONS` in [constants/projects.js](../../src/constants/projects.js)):

| Area | Permissions |
| --- | --- |
| Project | `VIEW_PROJECT`, `VIEW_WORK`, `EDIT_SETTINGS`, `ARCHIVE_PROJECT`, `MANAGE_MEMBERS`, `MANAGE_ROLES` |
| Work | `CONFIGURE_BOARD`, `MANAGE_BACKLOG`, `MANAGE_SPRINTS`, `CANCEL_SPRINTS`, `EDIT_TASKS`, `COMMENT`, `MODERATE_COMMENTS`, `DEPENDENCY_MANAGE` |
| Retro | `RETRO_MANAGE`, `RETRO_CONTRIBUTE` |
| Time and planning | `LOG_TIME`, `TIME_VIEW_ALL`, `ALLOCATION_MANAGE`, `ALLOCATION_VIEW_ALL`, `ALLOCATION_VIEW_OWN`, `MILESTONE_MANAGE`, `MILESTONE_LINK` |
| Other | `EDIT_CHARTER`, `INTEGRATION_MANAGE`, `CALENDAR_FEED` |

Some responses also carry their own flags, which **take precedence for that object**: `canEdit`, `canDelete`, `canManage`, `canLog`, `canContribute`, `scope`. Use them; they also know about closed or read-only states.

**Members vs. workspace admins.** A workspace admin can open any project in the workspace, but if they are not a member, member-only parts stay hidden: Chat, Timeline, Files, the charter, milestones, the Assistant. `tabsFor(template, member)` handles the tabs.

**Read-only.** `isProjectReadOnly(project)` reads the response's `readOnly`. It is true for completed or archived projects and for any project in an archived workspace. `ProjectPage`'s `writable` follows it, and so do the task page, chat and the time report.

## 4. Settings tab

| | |
| --- | --- |
| Route | `…/settings/:section`, built with `projectSettingsPath`; the old `/members` URL redirects to `settings/people` |
| Components | [src/components/projects/settings/](../../src/components/projects/settings/): `ProjectSettingsTab`, `SettingsNav`, `GeneralSection`, `PeopleSection`, `MembersSection`, `ArchiveSection`, `IntegrationsSection`; [BoardColumnsSection](../../src/components/board/BoardColumnsSection.jsx); [JiraImportSection](../../src/components/jiraimport/JiraImportSection.jsx) |
| Who sees what | `settingsSectionsFor` in [settingsSections.js](../../src/components/projects/settings/settingsSections.js) |

| Section | Content | Permission |
| --- | --- | --- |
| General (`general`) | name and description inline (`useProjectForm` + `ProjectFormFields`, `PATCH`), the project logo | `EDIT_SETTINGS`, writable |
| People and access (`people`) | members, search, add people or a team ([AddPeopleDialog](../../src/components/projects/AddPeopleDialog.jsx), [AddTeamDialog](../../src/components/projects/AddTeamDialog.jsx)), change roles ([ProjectRolesDialog](../../src/components/projects/ProjectRolesDialog.jsx)), remove ([RemoveMemberDialog](../../src/components/projects/RemoveMemberDialog.jsx)), what each role does | `MANAGE_MEMBERS`, `MANAGE_ROLES` |
| Board columns (`board`) | the columns and WIP limits; only `GET /board`, so it works without an active sprint | `CONFIGURE_BOARD` |
| Integrations (`integrations`) | GitHub, Slack, the project calendar feed | everyone who can open the project; changes need `INTEGRATION_MANAGE` |
| Complete or archive (`archive`) | complete / reopen / archive / restore (`projectActionsFor`) | `ARCHIVE_PROJECT` |
| Import from Jira (`jira-import`) | see [integrations.md §4](integrations.md#5-jira-import) | build flag + several permissions |

The header's Edit project window uses the same form as General.

**Error codes:** `409 LAST_PROJECT_MANAGER` (the project would have no manager), `400 INVALID_PROJECT_ROLES`, `400 BAD_REQUEST` (a person or team outside the workspace).

## 5. Lifecycle (summary)

A project is `ACTIVE`, `COMPLETED` or `ARCHIVED`. There is **no project delete**. [ProjectStatusDialog](../../src/components/projects/ProjectStatusDialog.jsx) handles Complete, Reopen, Archive and Restore; the closure summary and the handover export are described in [reporting-and-analytics.md §7](reporting-and-analytics.md#7-project-lifecycle-closure-and-handover).

## 6. Project charter

| | |
| --- | --- |
| Where | the Overview tab, under the description (there is no Charter tab; an old `/charter` URL goes to Overview) |
| Components | [src/components/charter/](../../src/components/charter/): `CharterGoals`, `GoalDialog`, `CharterScope`, `CharterStakeholders`, `StakeholderDialog`, `LinkedUserPicker`, `CharterHistory`, `CharterRecords` |
| Hook | [useCharter](../../src/components/charter/useCharter.js) |
| API | [charterApi.js](../../src/api/charterApi.js) |
| Helpers | [utils/charter.js](../../src/utils/charter.js) (`validateGoal`, `validateStakeholder`, `stakeholderRequest`, `scopeRequest`, `moveGoal`, `charterHistoryLine`), [constants/charter.js](../../src/constants/charter.js) |
| Tests | `tests/charter.test.js` |
| Visibility | members only; a workspace admin outside the project sees only the description |

- **Goals** are ordered, and each has a success measure.
- **In scope and Out of scope** are two rich texts (`RichTextEditor` without mentions, stored as JSON strings); both are sent on every save.
- **The stakeholder register.** Contact details stay in the hook's state, never in a shared store.
- **The goal and scope history.**
- **Who can edit.** Edit controls follow the charter's own `canEdit` (Project Manager and the Scrum Product Owner). They are off when the project is completed or archived (`409 CHARTER_READ_ONLY`).

## 7. States

| State | What shows |
| --- | --- |
| Loading the project | [ProjectSkeleton](../../src/components/projects/ProjectSkeleton.jsx), shown by the guard |
| Not found or no access | "Project not found"; a project opened under the wrong workspace redirects |
| Read-only | [ProjectStateBanner](../../src/components/projects/ProjectStateBanner.jsx) under the tabs; change controls hidden |
| A write refused as read-only | the client fires `PROJECT_STATE_STALE_EVENT`, and the project reloads |
| Empty Overview section (no goals, no milestones, …) | [OverviewEmpty](../../src/components/projects/overview/OverviewEmpty.jsx) |

## 8. Tests and status

- **Tests:** `tests/project.test.js`, `tests/roles.test.js`, `tests/charter.test.js`, `tests/closure.test.js`. Pages and dialogs have no automated tests.
- **Status:** implemented; the backend is in `main`.

## 9. Known limitations

- **No "remove from workspace" or "leave" action.** See [workspaces-and-teams.md](workspaces-and-teams.md#4-known-limitations).
- **No project delete.** This is by design; archive instead.
- **Unused code.** [ComingSoonPanel](../../src/components/projects/overview/ComingSoonPanel.jsx) is not imported anywhere.
