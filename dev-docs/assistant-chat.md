# Assistant chat and progress summaries (PMP-199)

Backend: `ai-docs.md` §14 (chat §14.2–§14.5, summaries §14.6–§14.10). The backend answers, cites, titles, keeps and
deletes conversations, and writes and counts the summaries; the frontend only shows what it sent.

## Who sees it

Project members with `VIEW_WORK`, Viewers included (`canSeeAssistant`). A completed or archived project keeps both,
read-only: the chat answers but proposes nothing. Conversations are private: the list has only the caller's own, and
anyone else's id (a PM's or admin's too) is a 404. Summaries are shared: one latest PROJECT and WEEKLY summary per project
and one SPRINT summary per sprint, the same for every member.

## Endpoints

[assistantChatApi.js](../src/api/assistantChatApi.js), base `/projects/{projectId}/ai/conversations`:

| Call | Notes |
| --- | --- |
| `GET ?page&size=20` | PageResponse, newest message first |
| `POST` | 201, an empty "New conversation"; the first question gives it its title |
| `PATCH /{id}` `{ title }` | trimmed, 1–120 characters; doesn't move it up the list or keep it longer |
| `DELETE /{id}` | 204, with all its messages, for good |
| `GET /{id}/messages?page&size=50` | **newest first**: the chat reverses each page and puts older pages above |
| `POST /{id}/messages` `{ message }` | 201 `{ conversation, userMessage, assistantMessage }`; 1–2,000 characters; 70 s client timeout |

A message: `{ id, role USER|ASSISTANT, text, sources[], steps[{ tool, label, status }], proposals[], stopReason, createdAt }`.
`stopReason` `TOOL_LIMIT` / `TIME_LIMIT` is a partial answer, still a 201. A conversation expires 30 days after its last
message (`expiresAt`).

[summariesApi.js](../src/api/summariesApi.js), base `/projects/{projectId}/ai/summaries`:

| Call | Notes |
| --- | --- |
| `GET /{kind}?sprintId` | `{ summary }`, `null` when none was generated; never calls the model, no cooldown |
| `POST /{kind}/generate?sprintId` | the new summary; `mode: "BASIC"` (a template) when AI is off or unavailable, still a success |

`kind` is `PROJECT`, `SPRINT` (Scrum, a started sprint: active or ended) or `WEEKLY`. A summary:
`{ kind, sprintId, text, mode AI|BASIC, keyNumbers[{ key, label, value, unit }], sources[], generatedBy, generatedAt,
periodFrom, periodTo }`. A key number's `unit` is `POINTS`, `TASKS`, `PERCENT`, `DAYS`, `HOURS` or `COUNT` (the weekly
risk counts), which `keyNumberValue` shows as the bare number ("3").

## Errors

| Code | Where | Shown |
| --- | --- | --- |
| `CONFLICT` 409 | ask / generate | a question of this conversation, or this summary, is still being worked on (our text: the shared `CONFLICT` text is "name in use") |
| `AI_DISABLED`, `AI_UNAVAILABLE`, `AI_RATE_LIMIT`, `AI_BUDGET_EXCEEDED` | ask | the shared texts in `apiError.js` |
| `AI_SUMMARY_COOLDOWN` 429 | generate | "once every 10 minutes", with the wait from `Retry-After` (`cooldownMessage`) |
| `RESOURCE_NOT_FOUND` 404 | any conversation call | deleted or expired: it leaves the list |
| `VALIDATION_ERROR` 400 | ask / rename | the backend's message |
| timeout (no answer in 70 s) | ask / generate | "took too long" (`assistantErrorText`) |

A refused question is never resent and stays in the input with the reason under it; nothing was saved.

## Screens

- **Rin's page** ([AssistantPage](../src/components/assistant/AssistantPage.jsx)): the assistant is called **Rin** in
  everything people read. One screen that never scrolls: the **Chat** fills it, with a side panel on its right (a drawer
  on narrow screens) holding **Needs attention** (Priorities, Delays, Bottlenecks, Dismissed as tabs) and **Summaries**
  behind a switch. Chat and Summaries also show in a completed or archived project.
- **Ask Rin** ([AskRin](../src/components/assistant/rin/AskRin.jsx)): the shell's floating button opens the same chat in a
  non-modal panel on any workspace page, for the project in the url or one picked in it; it uses the same endpoints and
  the same ChatThread, keeps each project's open conversation while closed, and isn't shown on Rin's page or the chats.
- **Chat** ([ChatSection](../src/components/assistant/chat/ChatSection.jsx)): the conversations on the left
  ([ConversationList](../src/components/assistant/chat/ConversationList.jsx), [useConversations](../src/components/assistant/chat/useConversations.js):
  New conversation, ⋯ Rename / Delete, "Show more"), the open one on the right
  ([ChatThread](../src/components/assistant/chat/ChatThread.jsx), [useChatThread](../src/components/assistant/chat/useChatThread.js)).
  The open conversation is `?conversation=<id>` in the url. New conversation only clears the selection: the conversation
  is created with the first question, and if that question is refused (AI off, budget, …) the empty conversation is
  deleted again, so no empty ones pile up (after a timeout it stays: the backend may still save the answer). Enter
  sends, Shift+Enter is a new line; while waiting the input is disabled with a loader and the question shows as pending.
  The pending question, its answer and its error belong to the conversation it was asked in: switching to another one
  while it's answered shows none of them there (one question at a time, so that input waits), while the conversation
  list is still updated. The input gets the focus back after a question finishes, never on page load. "Show earlier
  messages" keeps the scroll position.
- **A message** ([ChatMessage](../src/components/assistant/chat/ChatMessage.jsx)): the question as plain text in a
  bubble; the answer beside Rin's mark as safe Markdown, then why it stopped early, the proposal cards, the sources as
  pills ([SourceChips](../src/components/assistant/chat/SourceChips.jsx), omitted when empty), Steps (folded).
- **Proposal cards:** the one [ProposalCard](../src/components/assistant/ProposalCard.jsx) of PMP-200 (preview, Apply / Cancel,
  confirmations, Open in form); see [proposals.md](proposals.md). A settled card reloads the Assistant page's lists.
- **Summaries** ([SummariesSection](../src/components/assistant/summary/SummariesSection.jsx)): Project / Sprint / Weekly
  tabs (no Sprint in Kanban) over one [SummaryPanel](../src/components/assistant/summary/SummaryPanel.jsx)
  ([useSummary](../src/components/assistant/summary/useSummary.js)): author and time, period, "Basic summary", the text,
  key numbers, sources, Copy (plain text from `summaryPlainText`, no backend call) and Generate / Regenerate. The Sprint tab
  has a selector of the active and ended sprints (`summarySprints`) and waits for one before reading.
- **Overview card** ([AssistantCard](../src/components/assistant/AssistantCard.jsx)): under the top three insights, the
  first lines of the latest project summary and "Read the summary". It only reads; no summary yet (or a failed read) shows
  nothing.
- **Summarize this sprint** ([SummarizeSprintButton](../src/components/assistant/summary/SummarizeSprintButton.jsx)): on the
  Sprints tab's running sprint and an ended sprint's page; a dialog with that exact sprint's summary.

## Safe Markdown

[utils/markdown.js](../src/utils/markdown.js) turns text into a small tree and
[MarkdownText](../src/components/assistant/MarkdownText.jsx) draws it as React elements, never as HTML: a `<script>` in an
answer stays text. Paragraphs, `-` / `1.` lists, headings (as bold), `**bold**`, `*italic*`, `` `code` ``, `[text](url)` and
bare http(s) URLs. A link is kept only for an app path (`/…`, not `//…`) or an absolute http/https URL; `javascript:`,
`data:`, `file:` and the rest keep their words only. External links open in a new tab with `rel="noopener noreferrer"`.
A task key ("MOB-42") is a link only when a TASK source of that answer starts with it (`taskLinksFromSources`, through
`sourceLink`), and never inside another link.

## Helpers

[utils/assistantChat.js](../src/utils/assistantChat.js) (`questionError`, `upsertConversation`, `prependOlder`,
`stopReasonText`, `proposalItems`, `assistantErrorText`, `CHAT_ERROR_MESSAGES`) and
[utils/summary.js](../src/utils/summary.js) (`summaryKindsFor`, `summarySprints`, `keyNumberValue`, `summaryPlainText`,
`summaryPreview`, `cooldownMessage`), tested in `tests/`.

## Not done here

- Apply / Cancel of proposals (PMP-200).
- No streaming: the answer arrives whole, up to about a minute.
