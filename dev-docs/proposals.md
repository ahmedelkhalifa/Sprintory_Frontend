# Applying proposals (PMP-200, R35)

Source: `sprintory_backend/docs/ai-docs.md` §7 and §15 (contract of 20 Dec 2026). Shared rules are in [README.md](README.md).

The assistant never changes data by itself. A **proposal** is a stored draft; the user checks its preview and applies it, and the backend runs it through the normal services as that user. The frontend decides nothing: it shows what the backend sent and sends back what the user ticked.

## Endpoints

All under `/api/v1/projects/{projectId}/ai/proposals`, in [proposalsApi.js](../src/api/proposalsApi.js). Every success answers the proposal. None uses the LLM, so they work with the assistant turned off.

| Action | Call |
| --- | --- |
| Read | `GET /{id}` (also how the card checks after a network error) |
| Apply | `POST /{id}/apply` body `{ items?, confirmations?, confirmationText? }` |
| Cancel | `POST /{id}/cancel` (works in a read-only project) |
| From an insight | `POST /` body `{ type, parameters }` → `201` |

Another user's proposal and an unknown id are `404`. **Apply answers `200` whenever the proposal reached a final status, `FAILED` and `EXPIRED` included**, so the card has one path: show the returned proposal. `409 *_CONFIRMATION_REQUIRED` (proposal stays `PENDING`), `400` (wrong typed text or items) and `500` (stays `PENDING`) are the errors.

## The card

[ProposalCard](../src/components/assistant/ProposalCard.jsx), state in [useProposal](../src/components/assistant/useProposal.js), pure rules in [utils/proposal.js](../src/utils/proposal.js).

- **Pending:** summary, one block per preview item ("Medium → High" for an edit, only the proposed values for something new; enums and dates translated by `displayValue`). A description or comment is shown whole from `parameters.items[i]` (the preview cuts at 500 characters). Buttons Apply, Cancel and, for one item, Open in form.
- **Batch** (more than one item): a checkbox per item, all ticked; `items` is the ticked positions. Nothing ticked: Apply is disabled.
- **Confirmations:** a checkbox per `confirmations` entry; Apply waits for all. A `409` can name one the card didn't show: its checkbox is added and highlighted, the text comes from the **code** (`confirmationFromError`), never from `message`.
- **Destructive** (mechanism only, PMP-201 uses it): red warning, a text field, Apply enabled when it matches `confirmationText` ignoring case and spaces.
- **Afterwards:** Applied with links from `results` and their warnings (WIP), "N items were left out" for unticked ones; Failed with `failureReason`; Cancelled; Expired (also shown at once when `expiresAt` has passed). No buttons.
- One request at a time (a ref guards a double click); buttons wait while it runs. After a network error the card asks `GET` what the proposal is now, and offers "Check again" if that fails too.

## Where the card appears

- **Insight actions:** only `SET_PRIORITY`, `RAISE_TASK_PRIORITY` and `REASSIGN_TASK` have **Apply** (`canApplyAction`); every other type keeps its link. The button is named after the change (`applyActionText`: "Raise priority", "Set priority to High", "Reassign task"), with the task key added when a row has several actions or the task isn't the row's subject; the task link stays beside it ("Open the task to choose whom to replace"). Apply creates the proposal (`useInsightProposal`) and opens [ProposalDialog](../src/components/assistant/ProposalDialog.jsx) with the card. Rows on the Assistant page and the Why? panel have it; the Overview's card has no action links. In a read-only project (`writable` false) the links stay and there is no Apply. A `400` ("MOB-42 has several assignees. …") shows in the page's snackbar. When a card reaches a final status the page reloads its lists (the facts changed).
- **Chat answers:** [ChatMessage](../src/components/assistant/chat/ChatMessage.jsx) renders the same `ProposalCard` under an answer (`workspace` is passed down through `ChatSection`). When a card settles, the page's `onApplied` reloads the insight lists (active, dismissed, priorities and risks).
- **Via assistant:** task history and audit log entries with `source: "ASSISTANT"` show "via assistant" (`isViaAssistant`) next to the time / the actor.

## Open in form

`openInFormTarget` lives in the card, so it works in chat too. For one `CREATE_TASKS` item the button is "Open in form": [CreateTaskDialog](../src/components/tasks/CreateTaskDialog.jsx) opens with `initialValues` from `createTaskPrefill` (title, type, priority, story points, assignees, dates, description), and a note says labels, sprint and milestone weren't carried over (`droppedByForm`). For `UPDATE_TASKS`, `CREATE_SUBTASKS` and `ADD_COMMENT` the button is "Open task" (the task's page), because edits and comments there are inline fields with no form to prefill. The proposal stays pending; saving the form is a normal change, and a later Apply fails as "changed since this proposal".

## Not done here

Sprint, backlog, milestone, dependency, time and allocation actions and destructive actions (PMP-201); undo after apply.
