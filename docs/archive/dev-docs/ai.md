# AI assistant (agent foundation, PMP-196)

Source: `sprintory_backend/docs/ai-docs.md` §6, §7, §11 (contract of 17 Dec 2026). Shared rules are in [README.md](README.md).

## What the frontend does in this story

PMP-196 adds **no chat endpoint and no project page**. The frontend has two parts:

1. **Workspace settings → Assistant** (workspace admins only): the on / off switch, the monthly token limit, this month's usage and the usage by project and by user. It is a section of [WorkspaceSettingsDialog](../src/components/workspace/WorkspaceSettingsDialog.jsx): [AssistantSection](../src/components/assistant/AssistantSection.jsx) and [AssistantUsageTable](../src/components/assistant/AssistantUsageTable.jsx).
2. **One shared place for the four AI error codes** (`errorMessage` / `isAiError` in [utils/apiError.js](../src/utils/apiError.js)) for the chat and summary screens that come later.

## Endpoints

All three need `WORKSPACE_ADMIN` (members `403`, outside the workspace `404`). In [assistantApi.js](../src/api/assistantApi.js).

| Action | Method and path | Success |
| --- | --- | --- |
| Read settings | `GET /workspaces/{workspaceId}/assistant` | `200` settings |
| Change settings | `PUT /workspaces/{workspaceId}/assistant` body `{ enabled, monthlyTokenLimit }` | `200` settings |
| This month's usage | `GET /workspaces/{workspaceId}/assistant/usage` | `200` usage |

- Settings: `enabled`, `monthlyTokenLimit` (`null` = the maximum), `effectiveLimit`, `maximumLimit`, `usedTokens`, `serverLimitReached`, `available` (a provider is configured), `month` (`2026-12`, UTC).
- `PUT` always sends both fields (`settingsRequest`), so changing the switch never resets the limit. The limit is a positive whole number not above `maximumLimit`, or `null`. Above it: `400 VALIDATION_ERROR` "The limit cannot be above 1000000 tokens." (the field checks it first, `parseLimit`, with the same sentence). An archived workspace: `409 WORKSPACE_ARCHIVED`; reading stays allowed, so the section is shown read-only.
- Usage: `byProject` and `byUser` rows `{ calls, promptTokens, completionTokens, totalTokens }`, biggest first (the order is the server's). Names are snapshots: "Deleted project" / "Deleted user" come from the server. Never a prompt, answer or tool result.

## The section

- Switch saves at once; the limit field has its own Save (empty = the maximum, placeholder shows it). After a save the usage reloads (the effective limit changed).
- Usage bar against `effectiveLimit`: blue, amber from 80 %, red at 100 % (`usageTone`); the percent is not capped (an answer that started under the limit may end above it), the bar is.
- "Not configured on the server" when `available` is false; a warning when `serverLimitReached` (every workspace is refused until next month) or the workspace's own limit is used up (`assistantNotices`).
- Helpers in [utils/assistant.js](../src/utils/assistant.js).

## Error codes (shared)

| HTTP | Code | Text shown |
| --- | --- | --- |
| 503 | `AI_UNAVAILABLE` | The assistant is not available right now. |
| 409 | `AI_DISABLED` | The assistant is turned off for this workspace. Ask a workspace admin to turn it on. |
| 429 | `AI_RATE_LIMIT` | You have sent too many questions. Try again later. |
| 429 | `AI_BUDGET_EXCEEDED` | This month's assistant budget is used up. |

`errorMessage(err)` already returns these; a screen shows the text next to the input and **keeps the user's text**. Branch on the code (`isAiError`, `AI_ERROR_CODES`), never on the message. Provider errors, prompts and keys never reach the client.

## Audit log

`AI_SETTINGS_UPDATED` (area `WORKSPACE`, target the workspace) with `enabled` and/or `monthlyTokenLimit`, old → new (`null` = the maximum). The field name contains "token", so it is on the `SAFE_FIELDS` list in [constants/audit.js](../src/constants/audit.js); otherwise `SENSITIVE_FIELD` would hide it. Sentences: "Ada turned the assistant off", "Ada changed the monthly token limit from 1,000,000 to 400,000".

## Not in this story

The chat UI, saved conversations, summaries, the proposal cards and Apply (PMP-199, PMP-200, PMP-201); the insights UI is the foundation story's.
