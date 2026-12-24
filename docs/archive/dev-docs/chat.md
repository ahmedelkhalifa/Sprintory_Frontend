# Project chat channels

Backend contract: `docs/project-chat-docs.md`, R26 (V42). The project Chat tab and workspace Chats page share ProjectChatPanel. All actual project members can read; COMMENT posts, owners edit their own messages, moderators may delete. EDIT_SETTINGS plus membership manages channels. General is permanent, archived channels/closed projects are read-only. No AI or Slack changes.

## REST

All paths under /api/v1. GET /projects/{id}/chat/channels returns defaultChannelId, canManage, unreadCount, channels (id, name, defaultChannel, archivedAt, canPost, lastReadMessageId, unreadCount and timestamps). POST creates {name}, PATCH /channels/{channelId} renames, POST /archive or /restore changes state. POST /channels/{channelId}/read with {throughMessageId} advances own cursor. GET /chat/unread-counts?workspaceId=... returns project totals.

GET /projects/{id}/chat/channels/{channelId}/messages?limit=50&before=... returns {messages,nextBefore,hasMore}; oldest first. Use inclusive at={messageId} instead of before for a notification link; the anchor page ends at the target. Tombstones preserved. Old history endpoint sees General only.

## STOMP

Same native /ws/chat and 120 s purpose-limited socket token per connection, never log it. Subscribe to /topic/projects/{id}/chat/channels/{channelId} and /user/queue/errors. Send/edit/delete destinations /app/projects/{id}/chat/channels/{channelId}.send|edit|delete; preserve TipTap JSON shape and messageId. Event contains projectId and channelId on both envelope and message, type CREATED/EDITED/DELETED. Render only matching channel and project and deduplicate by ID. Metadata-only /topic/projects/{id}/chat/channels triggers debounced refetch of channel list/unread aggregates. Legacy topic is General only.

## UI

ProjectChatPanel selects the URL channelId or General and optional messageId, validates the requested ID, and remounts ChatSession by project/channel/anchor. ChannelPicker lists active and archived channels, handles create/rename/archive/restore; controls use server permissions. A historical view highlights the target, and Back to latest enables writing. Drafts are preserved for switches between channels in the mounted panel. useProjectChat reloads latest history after reconnect and filters foreign or stale responses. ChatMessageList acknowledges the latest rendered message only while focused/visible and near the bottom, never an anchored historic page. useChatUnread listens only to metadata topics for visible projects, refreshes on focus and after read acknowledgements. Counts are server-derived and independent from the bell.

## Notifications

Open returns CHAT with projectId, workspaceId, channelId and messageId; notificationTargetPath builds `/workspaces/:slug/projects/:id/chat?channelId=...&messageId=...`. Older PROJECT mention target still opens General. The workspace guard preserves the query when redirecting a numeric workspace ID to a slug.

## Tests

`npm test` (chat.test.js and notification.test.js cover scope/selection/validation/deep links), `npm run build`, manual two-user channel verification. Backend first, then frontend.
