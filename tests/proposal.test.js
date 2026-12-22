import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBody,
  canApply,
  canApplyAction,
  applyActionText,
  applyButtonText,
  labelParts,
  proposalKindLabel,
  proposalScope,
  confirmationFromError,
  droppedByForm,
  createTaskPrefill,
  displayValue,
  effectiveStatus,
  fieldLabel,
  fullRichText,
  leftOutCount,
  openInFormTarget,
  isViaAssistant,
  showsCurrent,
} from "../src/utils/proposal.js";

const workspace = { id: 7, slug: "acme" };
const project = { id: 12 };

const proposal = (fields = {}) => ({
  id: "b8544746",
  projectId: 12,
  status: "PENDING",
  actionType: "UPDATE_TASKS",
  parameters: { items: [{ taskId: 42, priority: "HIGH" }] },
  preview: {
    summary: "Change MOB-42",
    items: [{ label: "MOB-42 Login", changes: [{ field: "priority", current: "MEDIUM", proposed: "HIGH" }] }],
  },
  destructive: false,
  confirmationText: null,
  confirmations: [],
  results: [],
  expiresAt: "2999-01-01T00:00:00Z",
  ...fields,
});

const batch = (fields = {}) =>
  proposal({
    actionType: "CREATE_TASKS",
    parameters: { items: [{ title: "A" }, { title: "B" }, { title: "C" }] },
    preview: { summary: "Create 3 tasks", items: [{ label: "A", changes: [] }, { label: "B", changes: [] }, { label: "C", changes: [] }] },
    ...fields,
  });

test("only the three insight actions can be applied", () => {
  for (const type of ["SET_PRIORITY", "RAISE_TASK_PRIORITY", "REASSIGN_TASK"]) assert.equal(canApplyAction({ type }), true);
  for (const type of ["RESCHEDULE_TASK", "SPLIT_TASK", "REVIEW_ASSIGNMENT", "REPRIORITIZE_TASK", undefined]) {
    assert.equal(canApplyAction({ type }), false);
  }
});

test("a proposal past its expiry shows as expired, others keep their status", () => {
  assert.equal(effectiveStatus(proposal({ expiresAt: "2020-01-01T00:00:00Z" })), "EXPIRED");
  assert.equal(effectiveStatus(proposal()), "PENDING");
  assert.equal(effectiveStatus(proposal({ status: "APPLIED", expiresAt: "2020-01-01T00:00:00Z" })), "APPLIED");
});

test("values are shown as a person reads them", () => {
  assert.equal(displayValue("priority", "HIGH"), "High");
  assert.equal(displayValue("type", "BUG"), "Bug");
  assert.equal(displayValue("dueDate", "2026-12-24"), "Dec 24, 2026");
  assert.equal(displayValue("estimateMinutes", "90"), "1h 30m");
  assert.equal(displayValue("assignees", ["Ada", "Bob"]), "Ada, Bob");
  assert.equal(displayValue("title", null), null);
  assert.equal(displayValue("labels", []), null);
  assert.equal(fieldLabel("estimate"), "Story points");
  assert.equal(fieldLabel("somethingNew"), "Something New");
});

test("the current value shows for edits, and for new things only when there is one", () => {
  const edit = proposal();
  assert.equal(showsCurrent(edit, { current: null }), true);
  assert.equal(showsCurrent(batch(), { current: null }), false);
  assert.equal(showsCurrent(batch(), { current: "x" }), true);
});

test("the full description or comment comes from the parameters", () => {
  const p = proposal({ parameters: { items: [{ taskId: 1, body: "{rich}" }] } });
  assert.equal(fullRichText(p, 0, "comment"), "{rich}");
  assert.equal(fullRichText(p, 0, "description"), undefined);
  assert.equal(fullRichText(p, 5, "comment"), undefined);
});

test("Apply needs something ticked, every confirmation and a destructive proposal's text", () => {
  const withConfirmation = proposal({ confirmations: [{ type: "OPEN_SUBTASKS", message: "m" }] });
  assert.equal(canApply({ proposal: withConfirmation, ticked: [0], confirmed: [] }), false);
  assert.equal(canApply({ proposal: withConfirmation, ticked: [0], confirmed: ["OPEN_SUBTASKS"] }), true);
  assert.equal(canApply({ proposal: batch(), ticked: [], confirmed: [] }), false);
  // a confirmation that came with a 409 counts too
  const extra = [{ type: "BLOCKED_TASK", message: "m" }];
  assert.equal(canApply({ proposal: proposal(), ticked: [0], confirmed: [], extra }), false);
  assert.equal(canApply({ proposal: proposal(), ticked: [0], confirmed: ["BLOCKED_TASK"], extra }), true);

  const destructive = proposal({ destructive: true, confirmationText: "MOB-42" });
  assert.equal(canApply({ proposal: destructive, ticked: [0], confirmed: [], typedText: "" }), false);
  assert.equal(canApply({ proposal: destructive, ticked: [0], confirmed: [], typedText: " mob-42 " }), true);
  assert.equal(canApply({ proposal: proposal({ status: "APPLIED" }), ticked: [0], confirmed: [] }), false);
  assert.equal(canApply({ proposal: proposal({ expiresAt: "2020-01-01T00:00:00Z" }), ticked: [0], confirmed: [] }), false);
});

test("the apply body sends ticked items of a batch only, and only the ticked confirmations", () => {
  assert.deepEqual(applyBody({ proposal: proposal(), ticked: [0], confirmed: [] }), { confirmations: [] });
  assert.deepEqual(applyBody({ proposal: batch(), ticked: [2, 0], confirmed: [] }), { items: [0, 2], confirmations: [] });
  const own = proposal({ confirmations: [{ type: "OPEN_SUBTASKS", message: "m" }] });
  assert.deepEqual(applyBody({ proposal: own, ticked: [0], confirmed: ["OPEN_SUBTASKS", "UNKNOWN"] }).confirmations, ["OPEN_SUBTASKS"]);
  const destructive = proposal({ destructive: true, confirmationText: "MOB-42" });
  assert.equal(applyBody({ proposal: destructive, ticked: [0], confirmed: [], typedText: "mob-42" }).confirmationText, "mob-42");
});

test("a 409 is turned into a confirmation by its code", () => {
  const conflict = (code) => ({ response: { status: 409, data: { code, message: "for API clients" } } });
  assert.equal(confirmationFromError(conflict("OPEN_SUBTASKS_CONFIRMATION_REQUIRED")).type, "OPEN_SUBTASKS");
  assert.equal(confirmationFromError(conflict("BLOCKED_TASK_CONFIRMATION_REQUIRED")).type, "BLOCKED_TASK");
  assert.equal(confirmationFromError(conflict("SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED")).type, "SCHEDULE_CONFLICT");
  assert.notEqual(confirmationFromError(conflict("SCHEDULE_CONFLICT_CONFIRMATION_REQUIRED")).message, "for API clients");
  assert.equal(confirmationFromError(conflict("CONFLICT")), null);
  assert.equal(confirmationFromError({ response: { status: 400, data: { code: "OPEN_SUBTASKS_CONFIRMATION_REQUIRED" } } }), null);
  assert.equal(confirmationFromError(new Error("network")), null);
});

test("left-out items of an applied batch are counted", () => {
  assert.equal(leftOutCount(batch({ status: "APPLIED", results: [{ item: 0 }, { item: 2 }] })), 1);
  assert.equal(leftOutCount(batch()), 0);
});

test("create-task prefill keeps what the window has fields for", () => {
  const values = createTaskPrefill({
    title: "Login crash",
    type: "BUG",
    priority: "HIGH",
    estimate: 3,
    assigneeIds: [7],
    startDate: "2026-12-21",
    dueDate: "2026-12-23",
    description: "{doc}",
    labels: ["x"],
    sprintId: 3,
  });
  assert.deepEqual(values, {
    title: "Login crash",
    type: "BUG",
    priority: "HIGH",
    estimate: "3",
    assignees: [{ userId: 7 }],
    startDate: "2026-12-21",
    dueDate: "2026-12-23",
    description: "{doc}",
  });
  // dates only as a pair
  assert.deepEqual(createTaskPrefill({ title: "A", dueDate: "2026-12-23" }), { title: "A" });
});

test("Open in form: a form for a new task, the task page for the rest, nothing for a batch or a closed card", () => {
  const create = proposal({ actionType: "CREATE_TASKS", parameters: { items: [{ title: "A" }] } });
  assert.deepEqual(openInFormTarget(create, workspace, project), {
    kind: "create-task",
    label: "Open in form",
    values: { title: "A" },
    note: "",
  });
  const edit = openInFormTarget(proposal(), workspace, project);
  assert.equal(edit.to, "/workspaces/acme/projects/12/tasks/42");
  // the task page has no form to fill in, so the button says what it does
  assert.equal(edit.label, "Open task");
  assert.equal(openInFormTarget(proposal({ actionType: "ADD_COMMENT", parameters: { items: [{ taskId: 42, body: "x" }] } }), workspace, project).label, "Open task");
  const subtask = proposal({ actionType: "CREATE_SUBTASKS", parameters: { items: [{ parentTaskId: 42, title: "s" }] } });
  assert.equal(openInFormTarget(subtask, workspace, project).to, "/workspaces/acme/projects/12/tasks/42");
  assert.equal(openInFormTarget(batch(), workspace, project), null);
  assert.equal(openInFormTarget(proposal({ status: "APPLIED" }), workspace, project), null);
  assert.equal(openInFormTarget(proposal({ actionType: "SOMETHING_NEW" }), workspace, project), null);
});

test("the form says what it doesn't carry over", () => {
  assert.equal(droppedByForm({ title: "A" }), "");
  assert.equal(droppedByForm({ labels: [] }), "");
  assert.equal(droppedByForm({ labels: ["x"] }), "labels");
  assert.equal(droppedByForm({ labels: ["x"], sprintId: 3 }), "labels and sprint");
  assert.equal(droppedByForm({ labels: ["x"], sprintId: 3, milestoneId: 2 }), "labels, sprint and milestone");
  const create = proposal({ actionType: "CREATE_TASKS", parameters: { items: [{ title: "A", sprintId: 3 }] } });
  assert.match(openInFormTarget(create, workspace, project).note, /sprint/);
});

test("an Apply button is named after the change, and names the task when it could be mistaken", () => {
  const sources = [
    { type: "TASK", id: 12, label: "MOB-12 Login crash" },
    { type: "TASK", id: 7, label: "MOB-7 Payment API" },
  ];
  const raise = (taskId) => ({ type: "RAISE_TASK_PRIORITY", label: "Review MOB-12 …", parameters: { taskId } });
  // the backend's advice ("Review …", "Work on blocker first") is not the change
  assert.equal(applyActionText(raise(12), { sources, subjectId: 12 }), "Raise priority");
  assert.equal(applyActionText({ ...raise(7), label: "Work on blocker first" }, { sources, subjectId: 12 }), "Raise priority (MOB-7)");
  assert.equal(applyActionText(raise(12), { sources, subjectId: 12, several: true }), "Raise priority (MOB-12)");
  assert.equal(applyActionText({ type: "SET_PRIORITY", label: "x", parameters: { taskId: 12, priority: "HIGH" } }), "Set priority to High");
  assert.equal(applyActionText({ type: "SET_PRIORITY", label: "x", parameters: { taskId: 12 } }), "Set priority");
  assert.equal(applyActionText({ type: "REASSIGN_TASK", label: "Review assignment", parameters: { taskId: 12 } }), "Reassign task");
  // a task the insight doesn't list can't be named
  assert.equal(applyActionText({ ...raise(99), label: "Work on blocker first" }, { sources, subjectId: 12 }), "Raise priority");
});

test("applyActionText: a stuck column (only the column is a source) takes the key from the action's label", () => {
  const sources = [{ type: "COLUMN", id: 3, label: "In review" }];
  const actions = [12, 7, 9].map((id) => ({
    type: "RAISE_TASK_PRIORITY",
    label: `Review MOB-${id} before the sprint ends`,
    parameters: { taskId: id },
  }));
  const texts = actions.map((a) => applyActionText(a, { sources, subjectId: 3, several: true }));
  assert.deepEqual(texts, ["Raise priority (MOB-12)", "Raise priority (MOB-7)", "Raise priority (MOB-9)"]);
  // one action on its own stays plain
  assert.equal(applyActionText(actions[0], { sources, subjectId: null }), "Raise priority");
});

test("isViaAssistant: only source ASSISTANT", () => {
  assert.equal(isViaAssistant({ source: "ASSISTANT" }), true);
  assert.equal(isViaAssistant({ source: null }), false);
  assert.equal(isViaAssistant({}), false);
  assert.equal(isViaAssistant(null), false);
});

const batchOf = (actionType, count, extra = {}) => ({
  actionType,
  status: "PENDING",
  preview: { items: Array.from({ length: count }, (_, i) => ({ label: `APL-${i + 1} Task ${i + 1}` })) },
  ...extra,
});

test("proposalKindLabel names the change, for one item and for several", () => {
  assert.equal(proposalKindLabel(batchOf("UPDATE_TASKS", 1)), "Task change");
  assert.equal(proposalKindLabel(batchOf("UPDATE_TASKS", 3)), "Task changes");
  assert.equal(proposalKindLabel(batchOf("CREATE_TASKS", 2)), "New tasks");
  assert.equal(proposalKindLabel(batchOf("CLOSE_SPRINT", 1)), "Close sprint");
  assert.equal(proposalKindLabel(batchOf("MANAGEMENT_BATCH", 2)), "Several changes");
  assert.equal(proposalKindLabel(batchOf("SOMETHING_NEW", 1)), "Proposed change");
});

test("proposalScope counts the items, and the ticked ones of a batch that can be picked", () => {
  assert.equal(proposalScope(batchOf("UPDATE_TASKS", 1), 1), "");
  assert.equal(proposalScope(batchOf("UPDATE_TASKS", 3), 3), "3 tasks");
  assert.equal(proposalScope(batchOf("UPDATE_TASKS", 3), 2), "2 of 3 tasks");
  // a batch applied whole has no checkboxes, so nothing is left out
  assert.equal(proposalScope(batchOf("CLOSE_SPRINT", 2, { allItemsRequired: true }), 1), "2 changes");
});

test("applyButtonText names a destructive change and says how many of a batch go", () => {
  assert.equal(applyButtonText(batchOf("UPDATE_TASKS", 3), 3), "Apply");
  assert.equal(applyButtonText(batchOf("UPDATE_TASKS", 3), 2), "Apply 2 of 3");
  assert.equal(applyButtonText(batchOf("UPDATE_TASKS", 3), 0), "Apply");
  assert.equal(applyButtonText(batchOf("DELETE_TASK", 1, { destructive: true }), 1), "Delete task");
  assert.equal(applyButtonText(batchOf("UNKNOWN", 1, { destructive: true }), 1), "Apply");
});

test("labelParts splits a task key off an item's name", () => {
  assert.deepEqual(labelParts("APL-7 Fix login timeout"), { key: "APL-7", rest: "Fix login timeout" });
  assert.deepEqual(labelParts("Sprint 14"), { key: null, rest: "Sprint 14" });
  assert.deepEqual(labelParts(null), { key: null, rest: "" });
});
