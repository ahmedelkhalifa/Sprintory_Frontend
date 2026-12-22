import test from "node:test";
import assert from "node:assert/strict";
import {
  changesProject,
  changesSprints,
  closedApplyText,
  destructiveWarning,
  hasResultPage,
  isManagement,
  itemAction,
  managementPage,
  managementRows,
  resultInputs,
  resultWarning,
} from "../src/utils/managementProposal.js";
import {
  applyActionText,
  applyBody,
  areInputsComplete,
  canApply,
  canApplyAction,
  canPickItems,
  confirmationFromError,
  fullRichText,
  openInFormTarget,
  typedTextMatches,
} from "../src/utils/proposal.js";
import { readOnlyChatText } from "../src/utils/assistantChat.js";

const workspace = { id: 7, slug: "acme" };
const project = { id: 12, template: "SCRUM" };
const change = (field, current, proposed) => ({ field, current, proposed });

const management = (actionType, parameters, changes, fields = {}) => ({
  id: "p1",
  status: "PENDING",
  actionType,
  parameters: { items: [parameters] },
  preview: { summary: "s", items: [{ label: "Item", changes, inputs: fields.inputs ?? [] }] },
  destructive: false,
  confirmationText: null,
  confirmations: [],
  results: [],
  allItemsRequired: true,
  expiresAt: "2999-01-01T00:00:00Z",
  ...fields,
});

const closeSprint = (fields = {}) =>
  management(
    "CLOSE_SPRINT",
    { sprintId: 6 },
    [
      change("status", "ACTIVE", "COMPLETED"),
      change("goal achieved", null, "Choose on card"),
      change("goal note", null, null),
      change("unfinished tasks", "4", "Choose on card"),
      change("unfinished points", null, "11"),
    ],
    {
      inputs: [
        {
          name: "goalAchieved",
          label: "Sprint goal achieved?",
          kind: "SELECT",
          maxLength: null,
          choices: [{ value: "YES", label: "Yes" }, { value: "PARTIALLY", label: "Partially" }],
        },
        {
          name: "destination",
          label: "Destination for unfinished work",
          kind: "SELECT",
          maxLength: null,
          choices: [{ value: "BACKLOG", label: "Backlog" }, { value: "7", label: "Sprint 7" }],
        },
      ],
      confirmations: [{ type: "EARLY_SPRINT_CLOSE", message: "early" }],
      ...fields,
    },
  );

const lines = (proposal, template = "SCRUM") =>
  managementRows(proposal, 0, template).map((row) =>
    row.list
      ? `${row.label}: ${row.list.join(" | ")}`
      : `${row.label}: ${row.arrow ? `${row.current ?? "None"} -> ` : ""}${row.proposed ?? "None"}`,
  );

test("management actions are told from task actions", () => {
  assert.equal(isManagement({ actionType: "CLOSE_SPRINT" }), true);
  assert.equal(isManagement({ actionType: "MANAGEMENT_BATCH" }), true);
  assert.equal(isManagement({ actionType: "UPDATE_TASKS" }), false);
  assert.equal(isManagement({ actionType: "toString" }), false);
});

test("closing a sprint: what the card asks for isn't shown as a value", () => {
  assert.deepEqual(lines(closeSprint()), ["Status: Active -> Completed", "Unfinished tasks: 4", "Unfinished points: 11"]);
});

test("Apply waits for every choice and the early-close confirmation", () => {
  const state = { proposal: closeSprint(), ticked: [0], confirmed: ["EARLY_SPRINT_CLOSE"] };
  assert.equal(canApply(state), false);
  assert.equal(canApply({ ...state, inputs: { goalAchieved: "YES" } }), false);
  assert.equal(canApply({ ...state, inputs: { goalAchieved: "YES", destination: "99" } }), false);
  const inputs = { goalAchieved: "PARTIALLY", destination: "7" };
  assert.equal(canApply({ ...state, inputs }), true);
  assert.equal(canApply({ ...state, inputs, confirmed: [] }), false);
  assert.deepEqual(applyBody({ ...state, inputs: { ...inputs, extra: "x" } }), {
    confirmations: ["EARLY_SPRINT_CLOSE"],
    inputs,
  });
});

test("a required text can't be blank or too long, and is sent trimmed", () => {
  const field = { name: "reason", label: "Reason", kind: "TEXT", maxLength: 5, choices: [] };
  const cancel = management("CANCEL_SPRINT", { sprintId: 6 }, [change("reason", null, "Enter on card")], {
    inputs: [field],
    destructive: true,
    confirmationText: "Sprint 6",
  });
  assert.equal(areInputsComplete(cancel, { reason: "   " }), false);
  assert.equal(areInputsComplete(cancel, { reason: "abcdef" }), false);
  assert.equal(areInputsComplete(cancel, { reason: " abc " }), true);
  const state = { proposal: cancel, ticked: [0], confirmed: [], inputs: { reason: " abc " }, typedText: "sprint 6 " };
  assert.equal(canApply(state), true);
  assert.equal(canApply({ ...state, typedText: "Sprint 7" }), false);
  assert.deepEqual(applyBody(state), { confirmations: [], confirmationText: "sprint 6 ", inputs: { reason: "abc" } });
});

test("typed text: case and spaces don't matter, and a missing text never matches", () => {
  const destructive = { destructive: true, confirmationText: "SPR-12" };
  assert.equal(typedTextMatches(destructive, " spr-12 "), true);
  assert.equal(typedTextMatches(destructive, "SPR-13"), false);
  assert.equal(typedTextMatches({ destructive: true, confirmationText: null }, ""), false);
  assert.equal(typedTextMatches({ destructive: false }, ""), true);
});

test("a management batch is applied whole", () => {
  const items = [{ taskId: 31, position: "TOP" }, { taskId: 40, position: "AFTER", anchorTaskId: 31 }];
  const batch = {
    ...management("REORDER_BACKLOG", {}, []),
    parameters: { items },
    preview: {
      summary: "s",
      items: [
        { label: "SPR-31", changes: [change("position", "5", "TOP ")], inputs: [] },
        { label: "SPR-40", changes: [change("position", "9", "AFTER SPR-31")], inputs: [] },
      ],
    },
  };
  assert.equal(canPickItems(batch), false);
  assert.equal(canPickItems({ ...batch, allItemsRequired: false }), true);
  assert.equal("items" in applyBody({ proposal: batch, ticked: [0, 1], confirmed: [] }), false);
  assert.equal(managementRows(batch, 0)[0].proposed, "Top");
  assert.equal(managementRows(batch, 1)[0].current, "#9");
  assert.equal(managementRows(batch, 1)[0].proposed, "After SPR-31");
});

test("values read like the screens", () => {
  assert.deepEqual(
    lines(management("EDIT_SPRINT", { sprintId: 6, capacity: 30 }, [
      change("name", "Sprint 6", "Sprint 6"),
      change("goal", null, null),
      change("start", "2027-01-04", "2027-01-05"),
      change("capacity", null, "30"),
    ])),
    ["Name: Sprint 6", "Start date: Jan 4, 2027 -> Jan 5, 2027", "Capacity: None -> 30"],
  );
  assert.deepEqual(
    lines(management("CREATE_ALLOCATION", { userId: 3 }, [
      change("person", null, "Amir"),
      change("allocation %", null, "50"),
      change("note", null, null),
      change("peak load", null, "120% on 2027-01-04"),
      change("warnings", null, "[Amir is over 100% on 2027-01-04]"),
    ])),
    ["Person: Amir", "Allocation: 50%", "Peak load: 120% on Jan 4, 2027", "Warnings: Amir is over 100% on Jan 4, 2027"],
  );
  assert.deepEqual(lines(management("CREATE_ALLOCATION", {}, [change("warnings", null, "[]")])), []);
  assert.deepEqual(
    lines(management("SET_PROJECT_ROLES", {}, [change("roles", "MEMBER", "MEMBER, SCRUM_MASTER")])),
    ["Roles: Developer -> Developer, Scrum Master"],
  );
  assert.deepEqual(
    lines(management("LOG_TIME", {}, [change("date", null, "2026-12-21"), change("minutes", null, "120")])),
    ["Date: Dec 21, 2026", "Time: 2h"],
  );
  assert.deepEqual(
    lines(management("DELETE_TIME", {}, [change("entry", "2026-12-21 / 90 min", "Deleted")])),
    ["Time entry: Dec 21, 2026, 1h 30m -> Deleted"],
  );
  assert.deepEqual(
    lines(management("EDIT_BOARD_COLUMN", {}, [change("category", "IN_PROGRESS", "IN_PROGRESS"), change("WIP limit", null, "3")])),
    ["Category: In progress", "WIP limit: None -> 3"],
  );
  assert.deepEqual(lines(management("LINK_MILESTONE_TASKS", {}, [change("milestone", "Beta", null)])), ["Milestone: Beta -> None"]);
  assert.deepEqual(lines(management("REOPEN_PROJECT", {}, [change("state", "ARCHIVED", "ACTIVE")])), ["State: Archived -> Active"]);
});

test("nothing affected reads as None", () => {
  assert.deepEqual(lines(management("DELETE_MILESTONE", {}, [change("linked tasks", "0", "Unlinked")])), ["Linked tasks: None"]);
  assert.deepEqual(lines(management("DELETE_MILESTONE", {}, [change("linked tasks", "3", "Unlinked")])), ["Linked tasks: 3 -> Unlinked"]);
});

test("a name that looks like a code stays as it is", () => {
  assert.deepEqual(lines(management("DELETE_BOARD_COLUMN", {}, [change("column", "DONE", "Deleted")])), ["Column: DONE -> Deleted"]);
  assert.deepEqual(lines(management("CREATE_MILESTONE", {}, [change("name", null, "ACTIVE")])), ["Name: ACTIVE"]);
});

test("lists: a sprint's tasks, a deleted task's subtasks, a retrospective's cards", () => {
  const plan = management("PLAN_SPRINT", { taskIds: [1, 2, 3] }, [change("tasks", null, "[SPR-1 Login, fast, SPR-2 Pay…")]);
  assert.deepEqual(managementRows(plan, 0)[0].list, ["SPR-1 Login, fast", "SPR-2 Pay…", "and 1 more"]);
  assert.deepEqual(managementRows(management("PLAN_SPRINT", {}, [change("tasks", null, "[]")]), 0), []);

  const remove = management("DELETE_TASK", { taskId: 12 }, [change("subtasks", "[SPR-13 A, SPR-14 B]", "Deleted")]);
  assert.deepEqual(managementRows(remove, 0)[0].list, ["SPR-13 A", "SPR-14 B"]);
  assert.deepEqual(managementRows(management("DELETE_TASK", {}, [change("subtasks", "[]", "Deleted")]), 0), []);

  const retro = management(
    "OPEN_RETRO",
    { sprintId: 5, cards: [{ column: "WENT_WELL", body: "Pairing" }, { column: "IDEAS", body: "Demo" }] },
    [change("retrospective", "44", "Open"), change("cards", null, "[Card[column=WENT_WELL, body=Pairing]]")],
  );
  assert.deepEqual(lines(retro), ["Retrospective: Open", "Cards: Went well: Pairing | Ideas: Demo"]);
});

test("a text the preview cut is shown whole, as plain text", () => {
  const goal = "g".repeat(600);
  const plan = management("PLAN_SPRINT", { goal }, [change("goal", null, `${goal.slice(0, 499)}…`)]);
  assert.equal(managementRows(plan, 0)[0].proposed, goal);
  const milestone = management("CREATE_MILESTONE", { description: "plain" }, []);
  assert.equal(fullRichText(milestone, 0, "description"), undefined);
});

test("a mixed batch unwraps each item's own action", () => {
  const batch = {
    ...management("MANAGEMENT_BATCH", {}, []),
    parameters: {
      items: [
        { actionType: "LOG_TIME", parameters: { taskId: 42 } },
        { actionType: "SET_PROJECT_ROLES", parameters: { userId: 3 } },
      ],
    },
    preview: { summary: "s", items: [{ label: "SPR-42", changes: [change("minutes", null, "60")] }, { label: "Damir", changes: [] }] },
  };
  assert.deepEqual(itemAction(batch, 0), { type: "LOG_TIME", parameters: { taskId: 42 } });
  assert.equal(managementRows(batch, 0)[0].proposed, "1h");
  assert.equal(changesProject(batch), true);
  assert.equal(changesSprints(batch), false);
  assert.equal(changesSprints(closeSprint()), true);
});

test("every destructive action says what is lost", () => {
  const types = [
    "DELETE_TASK",
    "DELETE_MILESTONE",
    "DELETE_BOARD_COLUMN",
    "CANCEL_SPRINT",
    "REMOVE_PROJECT_MEMBER",
    "COMPLETE_PROJECT",
    "ARCHIVE_PROJECT",
  ];
  assert.equal(new Set(types.map((actionType) => destructiveWarning({ actionType }))).size, types.length);
  assert.ok(destructiveWarning({ actionType: "NEW_ONE" }));
});

test("a closed project takes only its own reopening, an archived workspace nothing", () => {
  const reopen = { actionType: "REOPEN_PROJECT" };
  const other = { actionType: "LOG_TIME" };
  assert.equal(closedApplyText(other, { readOnly: false, workspaceArchived: false }), "");
  assert.notEqual(closedApplyText(other, { readOnly: true, workspaceArchived: false }), "");
  assert.equal(closedApplyText(reopen, { readOnly: true, workspaceArchived: false }), "");
  assert.notEqual(closedApplyText(reopen, { readOnly: true, workspaceArchived: true }), "");
  assert.match(readOnlyChatText({ canReopen: true }), /reopening/);
  assert.match(readOnlyChatText(), /won't propose/);
});

test("the applied card names what was chosen", () => {
  const result = { item: 0, inputs: { goalAchieved: "PARTIALLY", destination: "7" } };
  assert.deepEqual(
    resultInputs(closeSprint(), result).map((input) => `${input.label} ${input.value}`),
    ["Sprint goal achieved? Partially", "Destination for unfinished work Sprint 7"],
  );
  assert.deepEqual(resultInputs(closeSprint(), { item: 0, inputs: {} }), []);
  assert.equal(resultWarning("[Over 100% on 2027-01-04]"), "Over 100% on Jan 4, 2027");
  assert.equal(resultWarning(null), "");
  assert.equal(hasResultPage({ actionType: "DELETE_TASK" }), false);
  assert.equal(hasResultPage({ actionType: "RESTORE_TASK" }), true);
});

test("each action opens the page where it's done by hand", () => {
  const to = (type, parameters = {}) => managementPage(management(type, parameters, []), workspace, project)?.to ?? null;
  const base = "/workspaces/acme/projects/12";
  assert.equal(to("PLAN_SPRINT"), `${base}/backlog`);
  assert.equal(to("DELETE_TASK", { taskId: 5 }), `${base}/tasks/5`);
  assert.equal(to("ADD_DEPENDENCY", { blockerId: 1, blockedId: 2 }), `${base}/tasks/2`);
  assert.equal(to("DELETE_MILESTONE", { milestoneId: 8 }), `${base}/milestones/8`);
  assert.equal(to("OPEN_RETRO", { sprintId: 5 }), `${base}/sprints/5`);
  assert.equal(to("CLOSE_RETRO", { retroId: 4 }), `${base}/sprints/retros/4`);
  assert.equal(to("REMOVE_PROJECT_MEMBER", { userId: 3 }), `${base}/settings/people`);
  assert.equal(to("ARCHIVE_PROJECT"), `${base}/settings/archive`);
  assert.equal(to("LOG_TIME", { taskId: "5" }), null);
  assert.equal(to("RESTORE_TASK", { taskId: 5 }), null);
  assert.deepEqual(openInFormTarget(management("PLAN_SPRINT", {}, []), workspace, project), {
    kind: "page",
    label: "Open backlog",
    to: `${base}/backlog`,
    note: "",
  });
});

test("an insight's move to the top of the backlog can be applied, any other move can't", () => {
  const move = (position) => ({ type: "REPRIORITIZE_TASK", label: "x", parameters: { taskId: 42, position } });
  assert.equal(canApplyAction(move("TOP")), true);
  assert.equal(canApplyAction(move("BOTTOM")), false);
  assert.equal(canApplyAction({ type: "REPRIORITIZE_TASK" }), false);
  assert.equal(applyActionText(move("TOP")), "Move to top of backlog");
});

test("closing early is a confirmation a 409 can ask for", () => {
  const err = { response: { status: 409, data: { code: "EARLY_CLOSE_CONFIRMATION_REQUIRED" } } };
  assert.equal(confirmationFromError(err).type, "EARLY_SPRINT_CLOSE");
});
