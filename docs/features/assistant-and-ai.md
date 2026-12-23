# Assistant and AI (Rin)

The project assistant, **Rin**. It covers rule-based insights (suggested priorities, delay risks, bottlenecks), the chat, progress summaries, proposals that change data only after the user applies them, the floating Ask Rin panel, and the workspace's AI settings.

**Requirements:** R32 AI prioritization, R33 delay risks, R34 bottlenecks, R35 corrective actions, R36 progress summaries, R37 explainability. **Backend:** [ai-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/ai-docs.md): insights §1–5, codes §6–7 and §11, priorities §12, chat and summaries §14, proposals §7, §15 and §16.
**Related:** [task-management.md](task-management.md) · [boards-and-sprints.md](boards-and-sprints.md) · [ui-and-design-system.md §7](../ui-and-design-system.md#7-rich-text) (Markdown)

## 1. Ground rules

- **The assistant is called Rin** (`RIN_NAME` in [utils/assistantChat.js](../../src/utils/assistantChat.js)). Every text people read says Rin, never "the assistant": settings, audit, errors, "via Rin". Code names keep `assistant`.
- **Rin's face** is [RinMark](../../src/components/assistant/rin/RinMark.jsx). It is a rounded CSS tile in the theme's `rin.*` colours with two white eyes, and it stays still at rest. Only while Rin answers (`thinking`) do the eyes glance and blink, using transforms only. Never use a flat sparkle icon.
- **The backend decides everything.** It scores, sorts, explains, filters by permission, validates, previews and applies. The frontend only puts the results into words. Never ship sample insights.
- **Rin never changes data on its own.** A write is always a stored proposal that the user previews and applies. The backend then runs the normal services as that user.
- **Who sees it.** Project members with `VIEW_WORK`, Viewers included (`canSeeAssistant`).

## 2. Insights: priorities, delays and bottlenecks

| | |
| --- | --- |
| Where | the Overview's [AssistantCard](../../src/components/assistant/AssistantCard.jsx) (the first three insights, Ask Rin, the latest project summary); Rin's page `…/assistant` ([AssistantPage](../../src/components/assistant/AssistantPage.jsx), `assistantPath`, in `OVERVIEW_PAGES`) |
| Components | [RinAside](../../src/components/assistant/RinAside.jsx), [NeedsAttention](../../src/components/assistant/NeedsAttention.jsx), [InsightRow](../../src/components/assistant/InsightRow.jsx), [PrioritySection](../../src/components/assistant/PrioritySection.jsx), [PriorityRow](../../src/components/assistant/PriorityRow.jsx), [WhyPanel](../../src/components/assistant/WhyPanel.jsx), [WhyButton](../../src/components/assistant/WhyButton.jsx), [SourceList](../../src/components/assistant/SourceList.jsx), [RiskMarker](../../src/components/assistant/RiskMarker.jsx), [TaskRiskProvider](../../src/components/assistant/TaskRiskProvider.jsx), [SprintRiskBanner](../../src/components/assistant/SprintRiskBanner.jsx) |
| Hooks | [useInsightLists](../../src/components/assistant/useInsightLists.js), [usePriorities](../../src/components/assistant/usePriorities.js), [useSuggestedPriorities](../../src/components/backlog/useSuggestedPriorities.js) |
| API | [insightsApi.js](../../src/api/insightsApi.js) (`listPriorities`, `getAiOrder`, insights, dismiss) |
| Helpers | [utils/insight.js](../../src/utils/insight.js) (`ASSISTANT_SECTIONS`, `RISK_TABS`, `factorShare`, `sourceLink`, `insightActionPath`, `insightSubjectLabel`, `canSeeAssistant`), `needsAttentionCount` in [utils/rin.js](../../src/utils/rin.js), [utils/priority.js](../../src/utils/priority.js) (`aiOrderRows`) |
| Tests | `tests/insight.test.js`, `tests/priority.test.js` |

### Rin's page

- **Fits one screen.** The page never scrolls. Rin's header takes one row, and the chat fills the rest.
- **The side panel** (`RinAside`) shows **Needs attention** and **Summaries** behind a small switch.
  - It sits beside the chat while the surface is at least 1000px wide; below that it is a drawer.
  - It can be hidden, and that choice is remembered as `rinAside`.
  - When the panel is hidden, the header shows a "Needs attention 5" button instead.

### The insight lists

- **Tabs.** `NeedsAttention` is one row of tabs, Priorities, Delays and Bottlenecks, plus Dismissed while "Show dismissed" is on. New rules fill these tabs; they never add pages.
- **Why? panel.** Every insight opens the same [WhyPanel](../../src/components/assistant/WhyPanel.jsx). It shows:
  - the severity, kind and score;
  - each factor's weight, value and contribution. Numbers are shown as the backend sent them and never added up.
  - the suggested actions, the sources and the rule version.
- **Dismiss is personal** and is stored on the backend; "Show dismissed" offers Undo.
  - A row leaves only after the backend answers `204`; then both lists reload.
  - A `404` means the facts have changed, so the lists reload.
- **Closed projects.** A completed or archived project says so, instead of "No issues found."

### Suggested priorities

- **Raise only.** The backend scores every open task and suggests raising a priority, never lowering it.
- **Backlog hints.** A row shows "Suggested: High · Why?" under its title.
- **Sort by suggested order** sorts only what is on screen. While it is on, nothing can be dragged and the menu's top and bottom moves are hidden, so the saved order never changes.
- **Rin's order.** With "Show all tasks", the score list shows at once. **Rin's order** (`getAiOrder`) replaces it when it comes back as `AI`, and the user can switch between Rin's order and score order. A `SCORE` answer keeps the score list and adds one quiet fallback line. "My tasks" sends `mine=true`.

### Delay risks and bottlenecks

- **Risk marker.** A task's `riskLevel` (`WARNING` / `CRITICAL`) shows as [RiskMarker](../../src/components/assistant/RiskMarker.jsx) on board cards and the task page.
- **Fetched on click.** The marker's Why? fetches the `DELAY_RISK` insights through `TaskRiskProvider`.
- **Sprint banner.** The Sprints tab's `SprintRiskBanner` shows the active sprint's delay risk.
- **Suggested actions** link to the page where the change is made (`insightActionPath`), unless they have Apply (§4).

## 3. Chat and summaries

| | |
| --- | --- |
| Where | Rin's page (chat and Summaries), the Ask Rin panel (§5), [SummarizeSprintButton](../../src/components/assistant/summary/SummarizeSprintButton.jsx) on the Sprints tab's running sprint and an ended sprint's page |
| Components | [chat/](../../src/components/assistant/chat/): `ChatSection`, `ConversationList`, `ConversationDialogs`, `ChatThread`, `ChatMessage`, `SourceChips`, `useChatThread`, `useConversations`; [RinComposer](../../src/components/assistant/rin/RinComposer.jsx); [MarkdownText](../../src/components/assistant/MarkdownText.jsx); [summary/](../../src/components/assistant/summary/): `SummariesSection`, `SummaryPanel`, `useSummary` |
| API | [assistantChatApi.js](../../src/api/assistantChatApi.js), [summariesApi.js](../../src/api/summariesApi.js) (both wait up to 70 s) |
| Helpers | [utils/assistantChat.js](../../src/utils/assistantChat.js) (`rinGreeting`, `RIN_EXAMPLES`, `chronological`, `prependOlder`, `assistantErrorText`), [utils/markdown.js](../../src/utils/markdown.js), [utils/summary.js](../../src/utils/summary.js) (`summaryPlainText`, `summarySprints`) |
| Tests | `tests/assistantChat.test.js`, `tests/markdown.test.js`, `tests/summary.test.js` |

### Conversations

- **Private.** Conversations belong to the caller. New, Rename and Delete are available, and the open one is `?conversation=` in the URL.
- **Created by the first question.** New only clears the selection; the conversation exists once the first question is sent.
- **Message order.** Pages of messages come newest first and are reversed for display.
- **Whole answers.** Nothing is streamed or resent.
- **A refused question** stays in the input, with `assistantErrorText` under it. A `409` means "still being answered".

### Answers

- **Safe Markdown.** Answers are drawn as Markdown with no HTML. Links go only to app paths or http(s), and task keys become links only when they appear in the answer's TASK sources.
- **Sources** are pills ([SourceChips](../../src/components/assistant/chat/SourceChips.jsx)).
- **Proposals** show as a [ProposalCard](../../src/components/assistant/ProposalCard.jsx) (§4).

### Summaries

- **Kinds.** Project / Sprint (Scrum, active or ended sprints) / Weekly.
- **What a summary shows:** "Basic summary" when `mode: BASIC`, key numbers and sources.
- **Copy as plain text** makes no backend call.
- **Generate / Regenerate** waits out `AI_SUMMARY_COOLDOWN` using `Retry-After`.
- **The Overview card** previews the latest project summary. It never generates one, and having none is not an error.
- **Closed projects** keep the chat and summaries, read-only.

## 4. Proposals (apply and cancel)

| | |
| --- | --- |
| Components | [ProposalCard](../../src/components/assistant/ProposalCard.jsx), [ProposalParts](../../src/components/assistant/ProposalParts.jsx), [ManagementChanges](../../src/components/assistant/ManagementChanges.jsx), [ProposalInputs](../../src/components/assistant/ProposalInputs.jsx), [ProposalDialog](../../src/components/assistant/ProposalDialog.jsx), [ApplyButton](../../src/components/assistant/ApplyButton.jsx) |
| Hooks | [useProposal](../../src/components/assistant/useProposal.js), [useInsightProposal](../../src/components/assistant/useInsightProposal.js) |
| API | [proposalsApi.js](../../src/api/proposalsApi.js) |
| Helpers | [utils/proposal.js](../../src/utils/proposal.js) (`proposalKindLabel`, `proposalScope`, `applyButtonText`, `applyActionText`, `canApplyAction`, `isViaAssistant`), [utils/managementProposal.js](../../src/utils/managementProposal.js) (`MANAGEMENT_ACTIONS`, `managementRows`, `managementPage`, `closedApplyText`, `changesProject`, `changesSprints`) |
| Tests | `tests/proposal.test.js`, `tests/managementProposal.test.js` |

### The card

The card is built like a code review's diff:

- **Header:** the kind of change and its size.
- **Summary:** what the change does.
- **Changes:** every change as "was → now".
- **Before applying:** a quiet group of points to check.
- **Warnings:** one icon line each.
- **Action bar:** Open in form, Cancel and Apply.
- **Outcome:** after Apply, the result replaces the preview. A cancelled or expired card folds to one line.

### Applying

- **Confirmations.** The card handles batch checkboxes, confirmation checkboxes (a `409` adds one) and typed confirmation.
- **One result path.** Apply answers `200` with the proposal for every final status, `FAILED` included.
- **Open in form.** For a new task it fills `CreateTaskDialog`, with a note on what wasn't carried over. For anything else it is "Open task".
- **Apply on insight actions.** Only `SET_PRIORITY`, `RAISE_TASK_PRIORITY` and `REASSIGN_TASK` have Apply on the Assistant page's rows and in the Why? panel (`canApplyAction`). The other actions stay links.
- **After apply:**
  - an applied proposal fires `TASKS_CHANGED`, so an open Board or Backlog reloads;
  - the Assistant page reloads the project or the summaries' sprints;
  - task history and the audit log show "via Rin".

### Planning, management and destructive actions

- **Words come from one table.** `managementRows` turns the preview's raw values into the screens' words. A new action type needs:
  - an entry in `MANAGEMENT_ACTIONS`;
  - its field words;
  - a page in `managementPage`;
  - a warning, if it is destructive.
- **Missing inputs.** `ProposalInputs` asks for required fields the action still needs (`preview.items[].inputs`). Batches marked `allItemsRequired` have no checkboxes.
- **Closed projects.** In a closed project only `REOPEN_PROJECT` can be applied (`closedApplyText`).

## 5. Ask Rin floating panel

| | |
| --- | --- |
| Where | a floating pill in the shell's bottom-right corner ([AskRin](../../src/components/assistant/rin/AskRin.jsx), in [AppShell](../../src/components/layouts/AppShell.jsx)) |
| Components | [RinPanelChat](../../src/components/assistant/rin/RinPanelChat.jsx), [MorphFromButton](../../src/components/assistant/rin/MorphFromButton.jsx) |
| Helpers | [utils/rin.js](../../src/utils/rin.js) (`rinPanelProject`, `rinProjectsFromPages`, `hidesAskRin`) |
| Tests | `tests/rin.test.js` |

### The panel

- **Non-modal.** It opens Rin's chat over any workspace page. There is no backdrop, scroll lock or focus trap, so the page still takes clicks. On phones it is full screen.
- **Size and place.** It is 400px wide and at most 640px tall, in the button's corner.
- **Animation.** It grows out of the button and shrinks back into it, using transform and opacity only (`MorphFromButton`). With reduced motion it simply fades.

### Which project

1. the project in the URL;
2. else the one picked in the panel;
3. else the last one used (`rinProject` in localStorage);
4. else the first project where `canSeeAssistant` is true.

### Staying mounted

- **Answers arrive while closed.** The panel mounts on first open and then stays mounted, so an answer still arrives while it is closed. The button's mark looks around meanwhile and gets a blue dot when the answer is there.
- **Open conversation per project.** It is kept in the button's state, not the URL.

### When it is hidden

- On Rin's page and on the chats pages (`hidesAskRin`), whose send buttons are in that corner.
- For someone who can't see any project's assistant.

## 6. Workspace settings → Assistant

| | |
| --- | --- |
| Where | [AssistantSection](../../src/components/assistant/AssistantSection.jsx) inside [WorkspaceSettingsDialog](../../src/components/workspace/WorkspaceSettingsDialog.jsx); admins only; read-only in an archived workspace |
| Components | [AssistantUsageTable](../../src/components/assistant/AssistantUsageTable.jsx) |
| API | [assistantApi.js](../../src/api/assistantApi.js) |
| Helpers | [utils/assistant.js](../../src/utils/assistant.js) (`parseLimit`), `errorMessage` / `isAiError` in [utils/apiError.js](../../src/utils/apiError.js) |
| Tests | `tests/assistant.test.js` |

- **On / off.** A switch turns the assistant on or off for the workspace.
- **Monthly token limit.** Empty means the server maximum; the limit can only be lowered.
- **Usage.** This month's usage bar, plus by-project and by-user tables.
- **The four AI error codes** have their texts in `errorMessage`. Screens show them next to the input and keep the draft.

  | Code | Status | Text |
  | --- | --- | --- |
  | `AI_DISABLED` | 409 | turned off for this workspace |
  | `AI_UNAVAILABLE` | 503 | no provider configured, or it failed |
  | `AI_RATE_LIMIT` | 429 | too many questions |
  | `AI_BUDGET_EXCEEDED` | 429 | this month's budget is used up |

## 7. Status and limitations

- **Status:** implemented; the backend is in `main`. Rule-based insights work without an AI provider, and summaries fall back to the Basic template without one.
- **No streaming.** Answers arrive whole after up to 70 s.
- **Real-provider check not recorded.** No check with a real LLM provider (`AI_PROVIDER=openai`) is recorded in this repository. Rule-based parts were checked with local data and test rules.
- **No component tests** for the page, the panel or the card; only their helpers are tested.
