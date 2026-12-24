# Applying proposals (PMP-200, PMP-201, R35)

Source: `sprintory_backend/docs/ai-docs.md` §7, §15 and §16 (contract of 20 Dec 2026). Shared rules are in [README.md](README.md).

The assistant never changes data by itself. A **proposal** is a stored draft; the user checks its preview and applies it, and the backend runs it through the normal services as that user. The frontend decides nothing: it shows what the backend sent and sends back what the user ticked.

## Endpoints

All under `/api/v1/projects/{projectId}/ai/proposals`, in [proposalsApi.js](../src/api/proposalsApi.js). Every success answers the proposal. None uses the LLM, so they work with the assistant turned off.

| Action | Call |
| --- | --- |
| Read | `GET /{id}` (also how the card checks after a network error) |
| Apply | `POST /{id}/apply` body `{ items?, confirmations?, confirmationText?, inputs? }` |
| Cancel | `POST /{id}/cancel` (works in a read-only project) |
| From an insight | `POST /` body `{ type, parameters }` → `201` |

Another user's proposal and an unknown id are `404`. **Apply answers `200` whenever the proposal reached a final status, `FAILED` and `EXPIRED` included**, so the card has one path: show the returned proposal. `409 *_CONFIRMATION_REQUIRED` (proposal stays `PENDING`), `400` (wrong typed text, items or inputs, the card keeps what was entered) and `500` (stays `PENDING`) are the errors.

## The card

[ProposalCard](../src/components/assistant/ProposalCard.jsx), state in [useProposal](../src/components/assistant/useProposal.js), pure rules in [utils/proposal.js](../src/utils/proposal.js).

- **Pending:** summary, one block per preview item ("Medium → High" for an edit, only the proposed values for something new; enums and dates translated by `displayValue`). A description or comment is shown whole from `parameters.items[i]` (the preview cuts at 500 characters). Buttons Apply, Cancel and, for one item, Open in form.
- **Batch** (more than one item): a checkbox per item, all ticked; `items` is the ticked positions. Nothing ticked: Apply is disabled.
- **Confirmations:** a checkbox per `confirmations` entry; Apply waits for all. A `409` can name one the card didn't show: its checkbox is added and highlighted, the text comes from the **code** (`confirmationFromError`), never from `message`.
- **Destructive** (PMP-201): a red warning per action that says what is lost (`destructiveWarning`), a text field, Apply enabled when it matches `confirmationText` ignoring case and spaces.
- **Afterwards:** Applied with links from `results` and their warnings (WIP), "N items were left out" for unticked ones; Failed with `failureReason`; Cancelled; Expired (also shown at once when `expiresAt` has passed). No buttons.
- One request at a time (a ref guards a double click); buttons wait while it runs. After a network error the card asks `GET` what the proposal is now, and offers "Check again" if that fails too.

## Where the card appears

- **Insight actions:** only `SET_PRIORITY`, `RAISE_TASK_PRIORITY`, `REASSIGN_TASK` and `REPRIORITIZE_TASK` with `position: "TOP"` ("Move to top of backlog", PMP-201) have **Apply** (`canApplyAction`); every other type keeps its link. The button is named after the change (`applyActionText`: "Raise priority", "Set priority to High", "Reassign task"), with the task key added when a row has several actions or the task isn't the row's subject; the task link stays beside it ("Open the task to choose whom to replace"). Apply creates the proposal (`useInsightProposal`) and opens [ProposalDialog](../src/components/assistant/ProposalDialog.jsx) with the card. Rows on the Assistant page and the Why? panel have it; the Overview's card has no action links. In a read-only project (`writable` false) the links stay and there is no Apply. A `400` ("MOB-42 has several assignees. …") shows in the page's snackbar. When a card reaches a final status the page reloads its lists (the facts changed).
- **Chat answers:** [ChatMessage](../src/components/assistant/chat/ChatMessage.jsx) renders the same `ProposalCard` under an answer (`workspace` is passed down through `ChatSection`). When a card settles, the page's `onApplied` reloads the insight lists (active, dismissed, priorities and risks).
- **Via assistant:** task history and audit log entries with `source: "ASSISTANT"` show "via assistant" (`isViaAssistant`) next to the time / the actor.

## Open in form

`openInFormTarget` lives in the card, so it works in chat too. For one `CREATE_TASKS` item the button is "Open in form": [CreateTaskDialog](../src/components/tasks/CreateTaskDialog.jsx) opens with `initialValues` from `createTaskPrefill` (title, type, priority, story points, assignees, dates, description), and a note says labels, sprint and milestone weren't carried over (`droppedByForm`). For `UPDATE_TASKS`, `CREATE_SUBTASKS` and `ADD_COMMENT` the button is "Open task" (the task's page), because edits and comments there are inline fields with no form to prefill. The proposal stays pending; saving the form is a normal change, and a later Apply fails as "changed since this proposal".

## Planning, management and destructive actions (PMP-201, §16)

The same card for backlog, sprints, milestones, dependencies, time, allocations, retrospectives, board columns, members and roles, the project's lifecycle, and deleting and restoring. No rule is repeated here: the backend offers only the tools the caller may use, so a card that shouldn't exist never arrives.

- **Preview:** [ManagementChanges](../src/components/assistant/ManagementChanges.jsx) with `managementRows` in [utils/managementProposal.js](../src/utils/managementProposal.js). The backend sends every value as text, so each field gets the screen's words: dates, "2h", "50%", role and column-category names, "After MBA-23", a sprint's tasks and a deleted task's subtasks as lists. A field an edit doesn't change shows its value once, an empty one isn't shown, and a text cut at 500 characters comes whole from `parameters` (plain text here, unlike a task's description).
- **Required fields** (`preview.items[].inputs`, [ProposalInputs](../src/components/assistant/ProposalInputs.jsx)): `SELECT` or `TEXT`, all required, e.g. the goal's outcome and the destination of a closed sprint, a cancel reason, a column's target, what happens to open tasks. Apply sends exactly those names, trimmed. The preview's "Choose on card" placeholders are left out, and the applied card shows what was chosen (`results[].inputs`).
- **Batches** have `allItemsRequired: true`: no checkboxes and no `items` in the body, all or nothing. `MANAGEMENT_BATCH` mixes simple actions (`parameters.items[i]` is `{ actionType, parameters }`), so each item says its own action (`itemAction`).
- **Early sprint close:** the confirmation `EARLY_SPRINT_CLOSE`, `409 EARLY_CLOSE_CONFIRMATION_REQUIRED`.
- **Closed project:** Apply only for `REOPEN_PROJECT`, nothing in an archived workspace (`closedApplyText`; the backend would turn the proposal into `FAILED` for good). Cancel always works. The chat's note says that reopening is the only change left (`readOnlyChatText`).
- **After Apply** the Assistant page reloads its insights, the project and its members when `changesProject` (roles, members, lifecycle: the header, banner and permissions follow), and the summaries' sprints when `changesSprints`. Every other page loads its data when it is opened.
- **By hand:** a single item has a button to the matching page (`managementPage`: "Open backlog", "Open milestone", "Open members", ...). Restoring a task has none.

**Backend gaps:** the preview sends bare ids for a new column's `after`, a sprint move's `after task` and an action item's `card`, so the card says "Column with id 3".

## Not done here

Undo after apply. Workspace and team administration, invitations, integrations, files, the charter and account settings are out of scope for the assistant.
