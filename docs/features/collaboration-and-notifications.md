# Collaboration and notifications

Project chat and the workspace Chats page, notifications and preferences, the audit log, and universal search. Comments and mentions on tasks are described in [task-management.md §5](task-management.md#5-comments-mentions-and-history).

**Requirements:** R05 audit log, R26 communication (mentions, chat), R27 notifications. Universal search has no requirement ID of its own. **Backend:** [project-chat-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-chat-docs.md), [notifications-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/notifications-docs.md), [audit-log-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/audit-log-docs.md), [search-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/search-docs.md), [mentions-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/mentions-docs.md).
**Related:** [architecture.md §9](../architecture.md#9-real-time) (real-time) · [ui-and-design-system.md §7](../ui-and-design-system.md#7-rich-text) (editor)

## 1. Project chat and workspace Chats

| | |
| --- | --- |
| Routes | `…/projects/:projectId/chat` (the Chat tab, [ProjectChatPage](../../src/pages/projects/ProjectChatPage.jsx)); `/workspaces/:workspaceSlug/chats` and `…/chats/:projectId` ([ChatsPage](../../src/pages/chats/ChatsPage.jsx)). Both take `?channelId=` and `?messageId=`. |
| Components | [src/components/chat/](../../src/components/chat/): `ProjectChatPanel` (shared by both routes), `ChatMessageList`, `ChatMessage`, `ChatComposer`; the editor in [src/components/editor/](../../src/components/editor/) |
| Hooks | [useProjectChat](../../src/hooks/useProjectChat.js) (history + STOMP), [useChatUnread](../../src/hooks/useChatUnread.js) (unread counts for a project list) |
| API | [chatApi.js](../../src/api/chatApi.js): `getChatSocketToken`, `getChatHistory`, `getChatChannels`, `createChatChannel`, `renameChatChannel`, `archiveChatChannel`, `markChatRead`, `getChatUnreadCounts` |
| Helpers | [utils/chat.js](../../src/utils/chat.js) (`chatSocketUrl`, `canOpenProjectChat`, `canWriteChat`, `channelNameError`, channel selection, `CHAT_READ_CHANGED`) |
| Library | `@stomp/stompjs` |
| Tests | `tests/chat.test.js`, `tests/notification.test.js` (deep links) |
| Status | Implemented; the backend is in `main`. |

### Channels

- **Every project has a permanent General channel.** Members with `EDIT_SETTINGS` can create, rename, archive and restore other channels.
- **The server controls the rest.** It sends each channel's permissions (`canPost`, `canManage`) and its read state (`lastReadMessageId`, `unreadCount`).
- **The URL picks the channel and message.** The selected channel and an optional message are in the URL (`?channelId=&messageId=`), and the panel checks the requested ids. Old project mention links open General.
- **Drafts and loaded history belong to one channel.**

### Messages and live updates

- **History.** Messages load over REST: 50 at a time, older pages with `before`, and a notification link anchored with `at`.
- **Live.** New messages arrive over STOMP:
  1. Every connect fetches a fresh `POST /chat/socket-token`, a short-lived token. It is never logged.
  2. The client subscribes to `/topic/projects/{id}/chat/channels/{channelId}` and to the channel list topic.
  3. Refusals arrive on `/user/queue/errors`.
- **Sending.** A send has no answer of its own. [ChatComposer](../../src/components/chat/ChatComposer.jsx) keeps the draft until the message comes back over the topic, or until it is refused.
- **Format.** Messages are TipTap documents sent as objects, with `@` mentions. They are shown with `RichText`, never as HTML.
- **Unread counts** come from the server and are never counted locally. Marking a channel read fires `CHAT_READ_CHANGED`.

### Who can do what

| Action | Who |
| --- | --- |
| Read | project members (Viewers included). A workspace admin outside the project cannot open the chat. |
| Post | `COMMENT`, plus the channel's `canPost` |
| Edit or delete own messages | the author |
| Delete others' messages | moderators |
| Manage channels | `EDIT_SETTINGS` and membership |

A 403 or 404 on the project means the caller is no longer a member. A read-only project refusal fires `PROJECT_STATE_STALE_EVENT`.

## 2. Notifications

| | |
| --- | --- |
| Where | the top bar's bell ([NotificationBell](../../src/components/layouts/NotificationBell.jsx)), Home's Recent updates, Settings → Notifications ([NotificationPreferences](../../src/components/settings/NotificationPreferences.jsx)), the Watch toggle on tasks |
| Hooks | [useNotificationStream](../../src/hooks/useNotificationStream.js), [useOpenNotification](../../src/hooks/useOpenNotification.js) |
| API | [notificationsApi.js](../../src/api/notificationsApi.js): `listNotifications`, `getUnreadCount`, `openNotification`, `markAllRead`, preferences, watch |
| Helpers | [utils/notification.js](../../src/utils/notification.js) (`notificationTargetPath`, `isGitHubNotification`), [constants/notifications.js](../../src/constants/notifications.js) |
| Tests | `tests/notification.test.js` |
| Status | Implemented; the backend is in `main`. |

### The bell and the live count

- **One bell covers all workspaces.** The unread count is live over SSE (`GET /notifications/stream`), with no replay. After a reconnect, an open list reloads page 0.
- **When the stream closes,** the hook calls `refreshSession()` and reconnects with backoff.
- **The list** loads when the bell opens, 10 at a time with "Load more".

### Opening a notification

- **The click** calls `openNotification`, which marks it read and returns its target, then goes to `notificationTargetPath(...)`. **Never build the route from the notification by hand.**
- **A `404`** shows "no longer available" on the item.

**Where it opens:**

| Notification | Opens |
| --- | --- |
| `MENTIONED` about a project (not a task) | a chat mention: the Chat tab |
| `CHAT` | the exact channel and message |
| `kind: "SPRINT"` | the sprint's page (an ended sprint, its retro, a mention on a card) |
| `SLACK_NEEDS_RECONNECTING`, `SLACK_FILE_SYNC_NEEDS_ATTENTION` | Settings → Integrations |
| lifecycle and handover | the project; the event also reloads the project state |
| `GITHUB_MOVE_SKIPPED` | the task; on Home it shows GitHub's mark instead of an avatar |

### Preferences and watching

- **Preferences.** A grid of category × in-app / email. Locked rows are always on. Every notification email links to `/settings`, where this grid lives.
- **Watching.** [TaskWatchToggle](../../src/components/tasks/TaskWatchToggle.jsx) on the task page and in the task windows.

## 3. Mentions

- **Where.** `@` mentions work in descriptions, comments and chat messages. They can name people and teams (`GET /projects/{id}/mentionables`).
- **Validation.** The backend checks each mention (`INVALID_MENTION`) and notifies the people mentioned.

## 4. Audit log

| | |
| --- | --- |
| Route | `/workspaces/:workspaceSlug/audit-log`, with filters in the URL |
| Page | [AuditLogPage](../../src/pages/workspace/AuditLogPage.jsx) (the sidebar's Audit log entry, admins only) |
| Components | [src/components/audit/](../../src/components/audit/): `AuditLogTable` (wide screens), `AuditLogCards` (one sentence per entry on phones), `AuditFilters`, `AuditChanges` |
| API | [auditApi.js](../../src/api/auditApi.js) |
| Helpers | [utils/audit.js](../../src/utils/audit.js) (`filtersFromSearchParams`, the change filter), [constants/audit.js](../../src/constants/audit.js) (an area and a label per action, `SAFE_FIELDS`) |
| Permissions | workspace admins only; members get the admins-only screen (`ACCESS_DENIED`) |
| Tests | `tests/audit.test.js` |

- **Read-only.** The log records key actions; nothing can be changed here.
- **Changed values.** A field whose name looks sensitive (token, secret, …) is hidden unless it is in `SAFE_FIELDS`. `monthlyTokenLimit` is listed there, because its name looks like a token.
- **Assistant changes** carry the `VIA_ASSISTANT_TEXT` mark (`isViaAssistant`, [utils/proposal.js](../../src/utils/proposal.js)) when the action came from an applied proposal.
- **Unknown actions.** An action without an entry in `constants/audit.js` shows a name made from its code.

## 5. Universal search

| | |
| --- | --- |
| Where | the top bar ([GlobalSearch](../../src/components/search/GlobalSearch.jsx)) and `/search?q=&workspaceId=\|projectId=&type=&page=` ([SearchPage](../../src/pages/search/SearchPage.jsx), all state in the URL, outside the workspace guard) |
| Components | `GlobalSearch`, [ScopeMenu](../../src/components/search/ScopeMenu.jsx), [SearchResultRow](../../src/components/search/SearchResultRow.jsx) |
| Hook | [useSearchScope](../../src/hooks/useSearchScope.js) |
| API | [searchApi.js](../../src/api/searchApi.js) (`GET /search`) |
| Helpers | [utils/search.js](../../src/utils/search.js) (`searchResultPath`) |
| Tests | `tests/search.test.js` |

**The dropdown:**

- It searches from 2 characters, after a 300 ms pause, and groups hits by kind.
- Enter, or "See all results", opens `/search`.
- Ctrl/⌘+K or `/` focuses the field. On phones it is a button that opens over the whole bar.

**Scope:**

- The default scope is the current workspace. "All workspaces" and "This project" are chips at the top of the dropdown.
- Tasks only come from projects the user is in, even for a workspace admin.

**Links:**

- Build a hit's route with `searchResultPath`, **never** from the response's `path`, which is an API path.
- A team hit opens `…/teams?team=<id>`.

## 6. Known limitations

- **No full notifications page.** There is no full page and no workspace filter in the bell; the bell has "Load more" only.
- **Chat sends go over STOMP only.** There is no REST send, so while the socket is down nothing can be sent; the draft stays in the composer. The two-user, multi-channel check from the old notes is manual and not automated.
- **No component tests.** The bell, chat panel, audit and search pages have no automated tests.
