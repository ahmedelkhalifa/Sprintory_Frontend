# Slack integration (R28)

Summary of the backend's `docs/slack-docs.md` (16 Dec 2026, file synchronization is its §12; the backend is on its branch
`features/slack-integration`, migrations V35 to V37, **not in its main yet**), for the frontend. API in [slackApi.js](../src/api/slackApi.js), pure helpers in
[utils/slack.js](../src/utils/slack.js), tests in [tests/slack.test.js](../tests/slack.test.js).

## What it is

- **One way.** Sprintory posts project updates to Slack channels and, when that is turned on, copies new project files
  there; it never reads Slack. Up to **five** channels per project (broken ones count), each with its own five event
  switches and one for files. Scrum and Kanban.
- The backend makes the OAuth state, talks to Slack, keeps the webhook URL encrypted and decides what is posted. The
  frontend never sees a Slack token or a webhook URL.
- Everyone in the Slack channel reads the updates, also people outside the project, so the page says so before it leaves
  for Slack.
- A channel is `CONNECTED` or `NEEDS_RECONNECTING` (Slack refused a message for good; nothing is posted until it is
  reconnected, and what was missed isn't sent later).

## File synchronization (`fileSync`)

- **Off by default, per channel.** While it is on, each new **project file** (the Files tab, [project-files.md](project-files.md))
  is copied to the channel as a real Slack file. Not task attachments, not files that were there before, and no later
  renames or deletes.
- **A copy can't be taken back.** Everyone in the channel can open it, also people outside the project, and it stays in
  Slack when the switch is turned off or the file is deleted here. That is why only this switch asks before it goes on.
- **`fileSyncStatus`** says whether Slack takes files, apart from `status`, which is about messages:

  | Value | Meaning | What to do |
  | --- | --- | --- |
  | `READY` | can be turned on | |
  | `REAUTH_REQUIRED` | no permission for files: connected before file sync, or Slack took it back | reconnect |
  | `CHANNEL_ACCESS_REQUIRED` | the app isn't in the channel, or the channel takes no files | fix it in Slack, then reconnect |

- The switch keeps its value when files stop working. After the repair only new uploads are sent.

## Who can do what

Everyone who can open the project reads the settings. Every change needs `INTEGRATION_MANAGE` (Project Manager, every
workspace admin) in a writable project and workspace: that is the response's `canManage`, and all buttons follow it.

## Endpoints

All under `/projects/{projectId}/integrations/slack`.

| Method | Path | Function | Notes |
| --- | --- | --- | --- |
| GET | `` | `getSlackSettings` | `{ configured, canManage, channels }`; `configured: false` = no Slack app on this server |
| POST | `/authorize` | `authorizeSlack` | `{ authorizeUrl, state }`; the state is the backend's, works once, 10 minutes; `503 SERVICE_UNAVAILABLE` |
| POST | `/callback` `{ code, state }` | `completeSlackAuthorization` | the channel, new or refreshed (same id and switches); `400 INVALID_TOKEN` / `SLACK_AUTHORIZATION_FAILED`, `409 SLACK_CHANNEL_LIMIT_REACHED`, `502 SLACK_UNAVAILABLE` |
| POST | `/cancel` `{ state }` | `cancelSlackAuthorization` | `204` |
| PATCH | `/channels/{id}` | `updateSlackSwitches` | **all five** event booleans every time, and `fileSync` (left out = unchanged, `null` is refused); answers the channel. Turning files on when they can't be sent: `409 SLACK_FILE_SYNC_UNAVAILABLE`, nothing changes |
| DELETE | `/channels/{id}` | `disconnectSlackChannel` | `204`; a repeat is a `404` |
| POST | `/channels/{id}/test` | `sendSlackTest` | `204` once Slack accepted it; `409 SLACK_NEEDS_RECONNECTING`, `429 SLACK_RATE_LIMIT`, `502`. A message only: it says nothing about files |

```jsonc
// channel: `id` goes in our urls, `channelId` is Slack's. connectedByName and configurationUrl can be null
{ "id": 12, "teamId": "T123", "teamName": "Example workspace", "channelId": "C123", "channelName": "#updates",
  "connectedById": 7, "connectedByName": "Sara Example", "connectedAt": "2026-12-14T12:00:00Z",
  "configurationUrl": "https://example.slack.com/services/B123", "status": "CONNECTED",
  "sprintEvents": true, "taskDone": true, "projectLifecycle": true, "taskCreatedAssigned": false, "includeSubtasks": false,
  "fileSync": false, "fileSyncStatus": "READY" }
```

A completed or archived project answers changes with the general `409 CONFLICT` ("Project is read-only."), which the rest
of the app reads as "name already in use"; `SLACK_MESSAGES` keeps the backend's words.

## How the frontend does it

- **Settings > Integrations > Slack** ([SlackSettingsCard](../src/components/integrations/SlackSettingsCard.jsx), between
  GitHub and Calendar): "2 of 5", one [SlackChannelRow](../src/components/integrations/SlackChannelRow.jsx) per channel and
  Add to Slack. The button stays on at five channels, because choosing a connected channel again refreshes it. Without
  Slack on the server, Add, Reconnect, the test and turning file sync on are off; the other switches and Disconnect
  still work.
- **Switches** save at once, one save at a time per channel, and show the new value while it saves. A refusal goes back to
  the last confirmed value with the reason; `403` / `404` / `409` also load the settings again. A Kanban project doesn't
  show Sprint events, but its value is still sent as it was (`slackSwitchRequest`).
- **File synchronization** is the sixth switch (`SLACK_FILE_SWITCH`). Turning it on opens the contract's warning
  (`SLACK_TEXTS.fileSyncWarning`) and sends nothing before "Share new files"; a refusal shows in that window. Turning it
  off saves at once, like the others, and is always possible; turning it on needs `canTurnOnFileSync`. When Slack takes
  no files, `fileSyncNotice` says why under the switches, with Reconnect: a warning if the switch is on (files are being
  missed), else an info. A broken connection shows only its own warning, because one reconnect repairs both. A backend
  that doesn't send `fileSync` gets no switch, and it is never sent to it (`hasFileSync`).
- **Notice for people who upload** ([SlackFilesNotice](../src/components/integrations/SlackFilesNotice.jsx)): names the
  channels that get a copy of every new file (`fileSharingText`; only channels that really get files, with the Slack
  workspace's name when there are several). It never blocks an upload: while it loads, or when the settings can't be
  loaded, nothing shows. It loads again when the window regains focus.
- **Test message**: success only after the `204`, never repeated by itself. Any failure loads the settings again, since a
  test can be how the backend finds out that the connection is broken.
- **Connecting**: Add to Slack (or Reconnect, which also says to choose the same channel to keep its switches) warns who
  will read the updates → `authorizeSlack` → `{ state, projectId, returnTo }` in sessionStorage (`saveSlackAttempt`, key
  `sprintory.slackConnect`) → Slack → **`/integrations/slack/callback`**
  ([SlackCallbackPage](../src/pages/integrations/SlackCallbackPage.jsx), signed in, outside the workspace routes). The page
  compares the state, uses up the saved attempt and takes the code out of the url and the history before it sends anything;
  the code goes out once (StrictMode too). Then back to the Integrations section, which says how it ended
  (`location.state.slackNotice`). Slack's `error` → `/cancel`, never `/callback`. Only a failed exchange or a wrong state
  stays on the page. `returnTo` must be a `/workspaces/...` path.
- **Disconnect** asks first. "Manage in Slack" is `configurationUrl`, only for https slack.com pages and never
  `hooks.slack.com` (`safeSlackUrl`).
- **Notifications** `SLACK_NEEDS_RECONNECTING` and `SLACK_FILE_SYNC_NEEDS_ATTENTION` (only files fail; both to the
  Project Managers, once per episode) open `settings/integrations`; clicked while already there, the card loads again.
- **Audit log**: labels for `SLACK_CHANNEL_CONNECTED`, `SLACK_CHANNEL_DISCONNECTED` and `SLACK_SWITCHES_CHANGED`.
  The changes are `slackChannel` (Slack's ids, "T123/C123") and `switches`, the Java text of all switches
  (`SlackSwitches[sprintEvents=true, ...]`), shown as the ones that are on, file sync first (the table cuts long values):
  "Sent to Slack: Task done → File synchronization, Task done" (`slackSwitchesText`; it depends on that text, so check it when the backend changes it).

## Gaps

- **The upload notice isn't on a page yet.** The Files tab came to `main` after this branch started. After merging
  `main`, add to [ProjectFilesTab](../src/components/files/ProjectFilesTab.jsx), right above
  `{(upload.submitting || error) && (`:

  ```jsx
  {canUpload && <SlackFilesNotice projectId={project.id} sx={{ mx: { xs: 2, sm: 3 }, mb: 2 }} />}
  ```

- Nothing is checked against the real backend or the real Slack yet: the pages were checked in a browser against a
  stand-in of this contract, and the field names, codes and audit text against the backend branch's code (`cd47882`). Until the backend is in, the Slack card shows its load error.
- Real Slack sign-in needs an **https** `FRONTEND_URL` (the deployed app or an https tunnel), not `http://localhost`.
- The audit log names a channel by Slack's ids, not by its name. Backend: please send the channel's name.
