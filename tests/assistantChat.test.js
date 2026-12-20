import test from "node:test";
import assert from "node:assert/strict";
import {
  appendConversations,
  assistantErrorText,
  chronological,
  expiryText,
  hasOlderPage,
  prependOlder,
  previewValue,
  proposalItems,
  proposalStatus,
  proposalSummary,
  questionCounter,
  questionError,
  removeConversation,
  stepFailed,
  stepsTitle,
  stopReasonText,
  titleError,
  upsertConversation,
} from "../src/utils/assistantChat.js";

test("questionError: blank and over 2,000 refused, 2,000 accepted", () => {
  assert.equal(questionError("   "), "Type a question first.");
  assert.equal(questionError("a".repeat(2000)), "");
  assert.equal(questionError(` ${"a".repeat(2000)} `), "");
  assert.match(questionError("a".repeat(2001)), /up to 2,000 characters\. This one has 2,001/);
});

test("questionCounter shows from 80%", () => {
  assert.equal(questionCounter("short"), "");
  assert.equal(questionCounter("a".repeat(1600)), "1,600 / 2,000");
});

test("titleError", () => {
  assert.equal(titleError("  "), "Give the conversation a name.");
  assert.equal(titleError("a".repeat(120)), "");
  assert.match(titleError("a".repeat(121)), /120/);
});

const c = (id, last, created = "2026-12-01T00:00:00Z") => ({ id, lastMessageAt: last, createdAt: created });

test("upsertConversation keeps the backend order: newest message first", () => {
  const list = [c("b", "2026-12-19T10:00:00Z"), c("a", "2026-12-18T10:00:00Z")];
  const moved = upsertConversation(list, c("a", "2026-12-20T10:00:00Z"));
  assert.deepEqual(moved.map((x) => x.id), ["a", "b"]);
  const fresh = upsertConversation(moved, c("n", null, "2026-12-20T11:00:00Z"));
  assert.deepEqual(fresh.map((x) => x.id), ["n", "a", "b"]);
  assert.deepEqual(removeConversation(fresh, "a").map((x) => x.id), ["n", "b"]);
  assert.deepEqual(appendConversations([c("a")], [c("a"), c("z")]).map((x) => x.id), ["a", "z"]);
});

test("messages: pages are newest first, shown oldest first", () => {
  const page1 = [{ id: 4 }, { id: 3 }];
  const shown = chronological(page1);
  assert.deepEqual(shown.map((m) => m.id), [3, 4]);
  assert.deepEqual(prependOlder(shown, [{ id: 3 }, { id: 2 }, { id: 1 }]).map((m) => m.id), [1, 2, 3, 4]);
  assert.equal(hasOlderPage({ page: 0, totalPages: 2 }), true);
  assert.equal(hasOlderPage({ page: 1, totalPages: 2 }), false);
});

test("expiryText", () => {
  const now = Date.parse("2026-12-20T00:00:00Z");
  assert.equal(expiryText({ expiresAt: "2027-01-18T13:00:00Z" }, now), "Deleted in 30 days");
  assert.equal(expiryText({ expiresAt: "2026-12-20T05:00:00Z" }, now), "Deleted within a day");
  assert.equal(expiryText({}, now), "");
});

test("stop reasons and steps", () => {
  assert.match(stopReasonText("TOOL_LIMIT"), /tool calls/);
  assert.match(stopReasonText("TIME_LIMIT"), /time/);
  assert.equal(stopReasonText("COMPLETED"), "");
  assert.equal(stepsTitle([{}, {}]), "Steps (2)");
  assert.equal(stepFailed({ status: "ERROR" }), true);
  assert.equal(stepFailed({ status: "OK" }), false);
});

test("proposal cards word what the backend sent", () => {
  const proposal = {
    actionType: "UPDATE_TASK",
    status: "PENDING",
    preview: {
      summary: "Set the priority of MOB-42 to High",
      items: [{ label: "MOB-42 Login page", changes: [{ field: "priority", current: "MEDIUM", proposed: "HIGH" }, { field: "title", proposed: "New" }] }],
    },
  };
  assert.equal(proposalSummary(proposal), "Set the priority of MOB-42 to High");
  assert.equal(proposalSummary({ actionType: "CREATE_TASK" }), "Create task");
  assert.deepEqual(proposalItems(proposal), [
    { label: "MOB-42 Login page", changes: [{ field: "Priority", current: "MEDIUM", proposed: "HIGH" }, { field: "Title", current: null, proposed: "New" }] },
  ]);
  assert.deepEqual(proposalItems({ preview: null }), []);
  assert.equal(proposalStatus("EXPIRED").text, "Expired");
  assert.equal(proposalStatus("NEW_ONE").text, "New one");
  assert.equal(previewValue({ a: 1 }), "…");
  assert.equal(previewValue(null), "—");
});

test("assistantErrorText: timeout, busy conversation, AI codes, expired conversation", () => {
  const res = (code, message = "backend") => ({ response: { data: { code, message } } });
  assert.match(assistantErrorText({ code: "ECONNABORTED" }, "x"), /too long/);
  assert.match(assistantErrorText(res("CONFLICT"), "x"), /still being answered/);
  assert.equal(assistantErrorText(res("AI_DISABLED"), "x"), "The assistant is turned off for this workspace. Ask a workspace admin to turn it on.");
  assert.match(assistantErrorText(res("RESOURCE_NOT_FOUND"), "x"), /no longer exists/);
  assert.equal(assistantErrorText(res("VALIDATION_ERROR", "Message is too long"), "x"), "Message is too long");
});
