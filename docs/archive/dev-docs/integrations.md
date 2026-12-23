# GitHub and calendar integrations (R28, PMP-58 / PMP-59; frontend PMP-190)

Summary of the backend's `docs/integrations-docs.md` (contract written before the code, 11 Dec 2026; backend PMP-189,
**not built yet**; acceptance PMP-191), for the frontend. APIs in [integrationsApi.js](../src/api/integrationsApi.js)
and [calendarFeedsApi.js](../src/api/calendarFeedsApi.js), pure helpers in [utils/github.js](../src/utils/github.js)
and [utils/calendarFeed.js](../src/utils/calendarFeed.js), screens in [src/components/integrations/](../src/components/integrations/).

## What it is

- **GitHub.** One GitHub App ("Sprintory") sends the platform webhooks. Branches, commits and pull requests that mention
  a task key (`SPR-12`, case-insensitive, not glued to other letters or digits) appear on that task or subtask; a
  merged PR moves its tasks and subtasks to the first `DONE` column when the project's **auto-move** is on. The backend
  finds the keys, stores the links and moves the tasks; the frontend only connects repositories and shows the links.
- **Calendar.** Private, read-only iCal feeds (a URL with a secret token) that calendar apps subscribe to: a
  **personal** feed (due dates of my assigned tasks, all my projects) and one **project** feed per project (sprints,
  milestones, task due dates). All-day events; apps refresh on their own schedule (Google up to a day).
- Scrum and Kanban alike. In an archived workspace or a `COMPLETED` / `ARCHIVED` project: events are ignored, the
  project feed is empty, and connect / disconnect / auto-move / creating a project feed answer `409`; reading works.

## Who can do what

| Action | Permission | Who |
| --- | --- | --- |
| See Settings > Integrations | project visible | every member, every workspace admin |
| Connect / disconnect, switch auto-move | `INTEGRATION_MANAGE` (the response's `canManage`) | Project Manager, every workspace admin |
| See a task's links and the board badge | `VIEW_WORK` | every member (a workspace admin outside the project: `403`) |
| Create / regenerate a project feed | `CALENDAR_FEED` | every role but Viewer |
| Delete one's own project feed | owner, project still visible | also in read-only states |
| Personal feed | signed in | everyone |

## Endpoints

| Method | Path | Function | Notes |
| --- | --- | --- | --- |
| GET | `/projects/{id}/integrations/github` | `getGitHubSettings` | `{ configured, installUrl, authorizeUrl, autoMove, branchCommits, canManage, connections }`; `configured: false` = no GitHub App on this server |
| POST | `/projects/{id}/integrations/github/authorize` `{ code }` | `authorizeGitHub` | `{ connectToken (10 min), repositories: [{ repositoryId, fullName, private, alreadyConnected }] }`; `400 GITHUB_AUTHORIZATION_FAILED`, `502 GITHUB_UNAVAILABLE` |
| POST | `/projects/{id}/integrations/github/repositories` `{ connectToken, repositoryId }` | `connectRepository` | `201` connection; `400 INVALID_TOKEN` / `BAD_REQUEST` (connect again), `409 GITHUB_REPOSITORY_LIMIT_REACHED` (5), `409 GITHUB_REPOSITORY_ALREADY_CONNECTED` |
| DELETE | `/projects/{id}/integrations/github/repositories/{connectionId}` | `disconnectRepository` | `204`; links stay, `repositoryDisconnected: true` |
| PATCH | `/projects/{id}/integrations/github` `{ autoMove }` and / or `{ branchCommits }` | `updateGitHubSettings` | answers the settings; a missing field stays as it is, neither is `400 BAD_REQUEST` |
| GET | `/projects/{id}/tasks/{taskId}/github-links?page&size` | `listGitHubLinks` | PageResponse of `{ id, type (BRANCH / COMMIT / PULL_REQUEST), title, number, state (OPEN / CLOSED / MERGED), author, url, repository, repositoryDisconnected, occurredAt }`, newest first |
| GET | `/calendar-feeds` | `listCalendarFeeds` | `{ personal: { createdAt } | null, projects: [{ projectId, projectName, projectKey, createdAt }] }`, never URLs |
| POST / DELETE | `/calendar-feeds/personal` | `createPersonalFeed` / `deletePersonalFeed` | POST creates or regenerates: `201 { url, createdAt }` |
| POST / DELETE | `/projects/{id}/calendar-feed` | `createProjectFeed` / `deleteProjectFeed` | as above; `403` for Viewers, `409` read-only |

Also: every `TaskResponse` has `pullRequest` (`{ number, state, url }` of the most recently changed linked PR, or
`null`); a status move made by GitHub has the actor `GitHub (PR #12) - <assignee>` (the assignee's id) or
`GitHub (PR #12)` with `actor.id: null`; the audit log has `GITHUB_REPOSITORY_CONNECTED`,
`GITHUB_REPOSITORY_DISCONNECTED` (`changes.repository`), `GITHUB_AUTO_MOVE_CHANGED` (`changes.autoMove`) and
`GITHUB_BRANCH_COMMITS_CHANGED` (`changes.branchCommits`, 16 Dec 2026). The
webhook (`POST /integrations/github/webhook`) and the feed download (`GET /ical/{token}.ics`) are for GitHub and
calendar apps only; the frontend never calls them.

## How the frontend does it

- **Settings > Integrations** (`settings/integrations`, [IntegrationsSection](../src/components/projects/settings/IntegrationsSection.jsx),
  for everyone who can open the project):
  - [GitHubSettingsCard](../src/components/integrations/GitHubSettingsCard.jsx): the active connections (name links to
    GitHub, "Connected by … on …", **Disconnect** with "Disconnect ahmed/sprintory-web? New activity will no longer
    be linked; existing links stay."), **Connect GitHub** while fewer than 5 are active ("Install the GitHub App" →
    `installUrl`, "I already installed it" → `authorizeUrl`), the **auto-move** switch ("Move linked tasks to Done
    when their pull request is merged"), the **branch commits** switch ("Link every commit on a task's branch, even
    without the key in its message", `branchCommits`, off by default: a new commit pushed to a branch whose name holds
    a key is linked to that task too), each sent alone and both disabled while one saves, and the disconnected ones
    greyed with "Repository disconnected on <date>".
    Every button follows `canManage`; without it an info line says who can. `configured: false` shows "GitHub is not
    configured on this server." A `403` / `409` on a switch or a `404` / `409` on Disconnect reloads the card.
  - [ProjectCalendarCard](../src/components/integrations/ProjectCalendarCard.jsx): the caller's own feed of this
    project (Create link, or Regenerate link and Delete), "Viewers can't create calendar feeds." for Viewers.
- **Connecting** (§3 of the contract): the card makes a random `state` (`newConnectState`), saves
  `{ state, projectId, returnTo }` in sessionStorage (`saveConnectAttempt`, key `sprintory.githubConnect`, trusted
  30 minutes) and sends the browser to GitHub with `?state=` / `&state=` (`withState`). GitHub returns to
  **`/integrations/github/callback?code=&state=`** ([GitHubCallbackPage](../src/pages/integrations/GitHubCallbackPage.jsx),
  inside the signed-in shell but outside the workspace routes): the state must match (else "The GitHub sign-in could
  not be verified. Try again."), the saved attempt is used up, the `code` is sent once (3.2, guarded against
  StrictMode). The page has the project / Integrations breadcrumb and the theme's h4; the repositories are a checkbox
  list in one card ("owner / name", `alreadyConnected` ticked and disabled, Private / Public in gray) with a footer
  that sticks to the bottom of the screen ("2 selected · 1 more can be connected", Back, Connect). At most
  what the limit leaves can be ticked (`connectRoom`, from the settings' active connections), and "Connect N
  repositories" sends 3.3 once per pick with the same `connectToken`, one after
  another (`connectAll`; the token is valid for its 10 minutes, not used up). All through: back to `returnTo` with
  "a/web and a/api are connected." (`connectedText`). Otherwise the page stays: the connected ones are marked, an alert
  lists what was connected, what wasn't and why, and what wasn't tried after a refusal that ends it (`CONNECT_STOPS`:
  an expired or invalid choice, which shows the error with what did connect, or the limit). An empty list says "Install the GitHub App on a repository
  first." with an install button; a refused or expired code / token sends the person back to connect again; a `409`
  stays on the page with the message. `installation_id` and `setup_action` are ignored.
- **Task page** ([TaskGitHubLinks](../src/components/integrations/TaskGitHubLinks.jsx), tasks and subtasks, every
  layout): one line per link: type icon, title (`#12 …` for PRs), the PR state in its color, author · repository ·
  time ago, "Repository disconnected", and an icon link to GitHub (`target="_blank"`, `rel="noopener noreferrer"`,
  only `https://github.com` urls, `safeGitHubUrl`). Titles are rendered as text, never HTML. 20 at a time with "Show
  more"; reloads when the window regains focus. **Hidden while there are no links, and when the list fails to load**
  (extra information, never an error on the task).
- **Board card** ([PullRequestBadge](../src/components/integrations/PullRequestBadge.jsx)): `#12` with a merge icon in
  the state's color (theme `pullRequest.open` / `merged` / `closed`, GitHub's green / purple / grey, light and dark),
  the state in its tooltip and label; it opens the PR in a new tab without opening the task or starting a drag.
- **Moves in the background** (§4.5): a merge can move a task's subtasks to Done without anyone touching the page,
  so the subtask list ([SubtaskList](../src/components/tasks/subtasks/SubtaskList.jsx)) and the parent's
  `subtaskDone` / `subtaskTotal` (TaskView's `refreshCounts`) reload when the window regains focus. Board cards pick it
  up on their next load. A move that couldn't happen (a blocked task, subtasks not done) notifies every watcher with
  `GITHUB_MOVE_SKIPPED` ([notifications.md](notifications.md)).
- **History** ([TaskHistory](../src/components/tasks/TaskHistory.jsx)): an entry whose actor has no id and a name
  starting with "GitHub" (`isGitHubActor`) gets a GitHub icon instead of an avatar; the name is shown as it comes.
- **Settings > Calendar feeds** ([CalendarFeedsSettings](../src/components/settings/CalendarFeedsSettings.jsx), on
  `/settings`, anchor `#calendar-feeds`): "My tasks" (personal) and one row per project the caller can create a feed
  for (`CALENDAR_FEED`, project not completed / archived, workspace not archived; projects of every workspace in the
  sidebar) plus any project they already have one of (`projectFeedRows`). Create runs at once; Regenerate ("The
  current link will stop working everywhere you added it. Continue?") and Delete ask first
  ([useFeedActions](../src/components/integrations/useFeedActions.jsx)). A new link is shown **once** in
  [FeedLinkDialog](../src/components/integrations/FeedLinkDialog.jsx) with Copy, "Keep this link private. Anyone with
  it can see these dates.", how to add it in Google Calendar, and "This link is shown only once…". The page never
  stores a URL.
- **Audit log:** labels and filter options for the four actions; `repository`, `autoMove` and `branchCommits` field labels.

## Gaps

- The backend (PMP-189) isn't built: the Integrations card shows its load error and tasks show no GitHub section until
  it is. Everything was checked against a stand-in of the contract (`acceptance/integrations/ui.js`, 37 checks).
- The project list has no lifecycle status yet (PMP-63), so a completed project's feed row offers Create link and the
  backend's `409` explains the refusal.
- Sprint and milestone links inside the feeds use the backend's `app.integrations.calendar.*-path`: the sprint page is
  `…/projects/{projectId}/sprints/{sprintId}`; milestones have no list page, so `…/milestones` should become the
  project Overview (`…/projects/{projectId}`), where the Milestones section is. To confirm with the backend.
