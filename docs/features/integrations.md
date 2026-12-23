# Integrations

GitHub, iCal calendar feeds, Slack and the one-time Jira import.

**Requirement:** R28 external integrations (GitHub, calendar, Slack). The Jira import has no requirement ID of its own. **Backend:** [integrations-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/integrations-docs.md), [slack-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/slack-docs.md), [jira-import-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/jira-import-docs.md), [jira-format-repair-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/jira-format-repair-docs.md).
**Related:** [projects-and-permissions.md §4](projects-and-permissions.md#4-settings-tab) (Settings) · [api-integration.md §9](../api-integration.md#9-frontend-routes-the-backend-depends-on) (callback routes)

## 1. Where integrations live

| Place | What it holds |
| --- | --- |
| Project → Settings → Integrations (`settings/integrations`, [IntegrationsSection](../../src/components/projects/settings/IntegrationsSection.jsx)) | [GitHubSettingsCard](../../src/components/integrations/GitHubSettingsCard.jsx), [SlackSettingsCard](../../src/components/integrations/SlackSettingsCard.jsx), [ProjectCalendarCard](../../src/components/integrations/ProjectCalendarCard.jsx). Everyone who can open the project sees the section. |
| `/settings` → Calendar feeds ([CalendarFeedsSettings](../../src/components/settings/CalendarFeedsSettings.jsx)) | personal and per-project iCal feeds |
| `/integrations/github/callback`, `/integrations/slack/callback` | [GitHubCallbackPage](../../src/pages/integrations/GitHubCallbackPage.jsx), [SlackCallbackPage](../../src/pages/integrations/SlackCallbackPage.jsx). They are outside the workspace routes. |
| Project → Settings → Import from Jira (`settings/jira-import`) | [JiraImportSection](../../src/components/jiraimport/JiraImportSection.jsx), [JiraExportGuide](../../src/components/jiraimport/JiraExportGuide.jsx) |

**Changing an integration** follows the responses' `canManage`, which corresponds to `INTEGRATION_MANAGE`. The tests are in `tests/integrations.test.js`, `tests/slack.test.js`, `tests/jiraSprintExport.test.js` and `tests/jiraTables.test.js`.

## 2. GitHub

| | |
| --- | --- |
| API | [integrationsApi.js](../../src/api/integrationsApi.js) |
| Helpers | [utils/github.js](../../src/utils/github.js): `saveConnectAttempt`, `withState`, `connectAll`, `safeGitHubUrl`, `isGitHubActor`, `pullRequestBadge`, `MAX_REPOSITORIES` |
| Components | `GitHubSettingsCard`, [TaskGitHubLinks](../../src/components/integrations/TaskGitHubLinks.jsx), [PullRequestBadge](../../src/components/integrations/PullRequestBadge.jsx) |
| Status | Implemented. The backend, including its webhook, is in `main`. |

**The backend does the work.** It finds task keys in branches, commits and PRs, stores the links, and moves a merged PR's tasks. The frontend counts and parses nothing.

### Connecting

- **Settings.** The card lists the connections. It offers Connect GitHub while there are fewer than 5 repositories, Disconnect, an auto-move switch, and a branch-commits switch (`branchCommits`: link every commit on a task's branch; off by default).
- **The OAuth round trip:**
  1. Connect leaves for GitHub with a random `state`, made in the frontend and saved in sessionStorage.
  2. GitHub returns to the callback page.
  3. The page checks the state and sends the one-time `code` once.
  4. It connects the chosen repositories: several at once, up to the limit, one request each with the same token (`connectAll`).

### What users see

- **On tasks.** Tasks and subtasks show their links (`TaskGitHubLinks`). Titles are plain text and URLs go through `safeGitHubUrl`. The section is hidden when there are no links or when loading fails.
- **On board cards.** Cards show the latest PR (`PullRequestBadge`, theme `pullRequest.*` colours).
- **In history.** A move made by GitHub shows a GitHub icon (`isGitHubActor`).
- **After a merge.** A merge can also move subtasks, so a task's subtask list reloads when the window regains focus.
- **Skipped moves.** A move GitHub had to skip (a blocked task, or one with open subtasks) becomes the notification `GITHUB_MOVE_SKIPPED`.

## 3. Slack

| | |
| --- | --- |
| API | [slackApi.js](../../src/api/slackApi.js) |
| Helpers | [utils/slack.js](../../src/utils/slack.js): `slackSwitchRequest`, `canTurnOnFileSync`, `fileSyncNotice`, `SLACK_TEXTS`, `SLACK_MESSAGES`, `saveSlackAttempt`, `MAX_SLACK_CHANNELS` |
| Components | `SlackSettingsCard`, [SlackChannelRow](../../src/components/integrations/SlackChannelRow.jsx), [SlackFilesNotice](../../src/components/integrations/SlackFilesNotice.jsx) |
| Status | Implemented; the backend is in `main`. The pages were checked against a stand-in only. |

**What Slack gets:** one-way project updates, and copies of new project files, sent to up to five channels per project. Each channel has its own five event switches and a file sync switch.

### The settings card

- **One row per channel.** Each row has switches that save at once, Send test message, Reconnect and Disconnect. Reconnect shows while the channel is `NEEDS_RECONNECTING`, or when Slack takes no files.
- **The switch request.** A switch always sends all five booleans (`slackSwitchRequest`). This includes the Sprint events switch, which a Kanban project doesn't show. It also sends `fileSync` when the backend sent it.
- **File sync.** File sync copies whole files, and the copies can't be taken back, so turning it on always asks first.
  - Whether Slack accepts files is `fileSyncStatus`, separate from `status`.
  - `SlackFilesNotice` on the Files tab tells uploaders which channels get a copy.

### Connecting

1. The card first warns who will be able to read the updates.
2. It leaves for Slack with the **backend's** `state`, kept in sessionStorage. (GitHub's state is made in the frontend.)
3. The callback page checks the state, cleans the URL, and sends the one-time `code` once, or cancels.
4. It returns to Integrations with a `slackNotice`.

### Errors and notifications

- Errors use `SLACK_MESSAGES`. Here `CONFLICT` means a read-only project.
- The `SLACK_NEEDS_RECONNECTING` and `SLACK_FILE_SYNC_NEEDS_ATTENTION` notifications open the Integrations section.
- **The real Slack sign-in needs an https frontend.**

## 4. Calendar feeds (iCal)

| | |
| --- | --- |
| API | [calendarFeedsApi.js](../../src/api/calendarFeedsApi.js) |
| Helpers | [utils/calendarFeed.js](../../src/utils/calendarFeed.js) |
| Components | `CalendarFeedsSettings`, `ProjectCalendarCard`, [FeedLinkDialog](../../src/components/integrations/FeedLinkDialog.jsx), [FeedActions](../../src/components/integrations/FeedActions.jsx), [useFeedActions](../../src/components/integrations/useFeedActions.jsx) |
| Permission | `CALENDAR_FEED` for project feeds |

- **Kinds of feed.** A user can have a personal feed and one feed per project.
- **The URL is shown once.** A feed URL comes only from create or regenerate. It is shown once in `FeedLinkDialog` and never stored by the frontend.

## 5. Jira import

| | |
| --- | --- |
| API | [jiraImportApi.js](../../src/api/jiraImportApi.js) |
| Helpers | [utils/jiraSprintExport.js](../../src/utils/jiraSprintExport.js) (`jiraSprintExportUrl`: builds a Jira Cloud sprint export URL, never contacts Jira); [tableNodes.js](../../src/components/editor/tableNodes.js) (the editor's table nodes for imported Jira tables) |
| Visibility | `VITE_ENABLE_JIRA_IMPORT=true` **and** a writable Scrum project **and** `EDIT_SETTINGS` + `EDIT_TASKS` + `CONFIGURE_BOARD` + `VIEW_WORK` **and** an active workspace (`settingsSectionsFor`). The backend checks again and needs `SPRINTORY_JIRA_IMPORT_ENABLED`. |
| Status | Implemented behind a build flag; for an approved migration window only. |

- **What it is.** A **one-time migration**, not a sync. It imports a Jira CSV export, plus an optional sprint JSON, into a new, empty Scrum project.
- **The steps:**
  1. Preview: counts, skipped items and warnings.
  2. Match Jira assignees to project members.
  3. Type `IMPORT` to run it.
  4. Download the issue mapping.
- **Descriptions.** Jira descriptions, tables included, are converted on the backend.
- **The guide.** [JiraExportGuide](../../src/components/jiraimport/JiraExportGuide.jsx) shows how to export from Jira, with screenshots from [src/assets/jira-import-guide/](../../src/assets/jira-import-guide/).

## 6. Known limitations

- **Slack and GitHub not checked end to end.** No check against the real providers is recorded in this repository; Slack was checked against a stand-in. Real Slack sign-in needs https.
- **GitHub connection limit.** A project can have at most 5 GitHub repositories and 5 Slack channels; the backend enforces both limits.
- **Jira import is single-assignee.** An imported task gets at most one assignee.
- **No component tests.** The settings cards and the callback pages have none.
