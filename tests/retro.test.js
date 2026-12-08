import test from "node:test";
import assert from "node:assert/strict";
import {
  actionCreatedText,
  actionTitle,
  addAction,
  applyVote,
  canToggleVote,
  columnItems,
  EMPTY_RETRO_ACTION,
  removeItem,
  replaceItem,
  retroActionRequest,
  retroEntry,
  retroOutcome,
  retroPath,
  sprintTimeline,
  validateRetroAction,
  votesText,
} from "../src/utils/retro.js";

const doc = (...paragraphs) =>
  JSON.stringify({ type: "doc", content: paragraphs.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })) });

const card = (id, extra = {}) => ({
  id,
  column: "TO_IMPROVE",
  createdAt: `2026-11-26T10:0${id}:00Z`,
  voteCount: 0,
  votedByMe: false,
  ...extra,
});

const retro = (extra = {}) => ({ id: 7, votesPerMember: 3, votesLeft: 2, items: [card(1), card(2)], actions: [], ...extra });

const scrum = (...permissions) => ({ id: 15, template: "SCRUM", permissions });

test("retroPath is under the Sprints tab", () => {
  assert.equal(retroPath({ slug: "acme" }, { id: 15 }, 7), "/workspaces/acme/projects/15/sprints/retros/7");
});

test("retroEntry offers Create to a manager of an ended sprint without a retro", () => {
  const manager = scrum("VIEW_WORK", "RETRO_MANAGE");
  assert.equal(retroEntry({ status: "COMPLETED", retroId: null }, manager), "create");
  assert.equal(retroEntry({ status: "CANCELLED", retroId: null }, manager), "create");
  // a backend without retros yet sends no retroId
  assert.equal(retroEntry({ status: "COMPLETED" }, manager), "create");
  assert.equal(retroEntry({ status: "COMPLETED", retroId: null }, manager, { writable: false }), null);
  assert.equal(retroEntry({ status: "COMPLETED", retroId: null }, scrum("VIEW_WORK", "RETRO_CONTRIBUTE")), null);
});

test("retroEntry offers Open to everyone who can see the work, also when the project is read-only", () => {
  const sprint = { status: "COMPLETED", retroId: 7 };
  assert.equal(retroEntry(sprint, scrum("VIEW_WORK")), "open");
  assert.equal(retroEntry(sprint, scrum("VIEW_WORK", "RETRO_MANAGE"), { writable: false }), "open");
  assert.equal(retroEntry(sprint, scrum()), null);
});

test("retroEntry offers nothing before the sprint ends or outside Scrum", () => {
  const manager = scrum("VIEW_WORK", "RETRO_MANAGE");
  assert.equal(retroEntry({ status: "ACTIVE" }, manager), null);
  assert.equal(retroEntry({ status: "PLANNED" }, manager), null);
  assert.equal(retroEntry({ status: "COMPLETED", retroId: 7 }, { ...manager, template: "KANBAN" }), null);
  assert.equal(retroEntry(null, manager), null);
  assert.equal(retroEntry({ status: "COMPLETED" }, null), null);
});

test("retroOutcome is the goal answer, or that the sprint was cancelled, or nothing", () => {
  assert.deepEqual(retroOutcome({ status: "COMPLETED", goalAchieved: "YES" }), {
    value: "YES",
    label: "Goal achieved",
    tone: "success.main",
  });
  assert.equal(retroOutcome({ status: "COMPLETED", goalAchieved: "PARTIALLY" }).label, "Goal partially achieved");
  assert.equal(retroOutcome({ status: "COMPLETED", goalAchieved: "NO" }).tone, "error.main");
  // a cancel wins, even with an answer left over
  assert.equal(retroOutcome({ status: "CANCELLED", goalAchieved: "YES" }).value, "CANCELLED");
  assert.equal(retroOutcome({ status: "COMPLETED", goalAchieved: null }), null);
  assert.equal(retroOutcome(null), null);
});

// a 15-day sprint, Nov 24 – Dec 8, that ended on `day` of December (noon on the user's own clock)
const ended = (day, extra = {}) => ({
  status: "COMPLETED",
  startDate: "2026-11-24",
  endDate: "2026-12-08",
  completedAt: new Date(2026, 11, day, 12).toISOString(),
  ...extra,
});
const NOW = new Date(2026, 11, 8);

test("sprintTimeline fills the bar for a sprint completed on its last day", () => {
  assert.deepEqual(sprintTimeline(ended(8), NOW), {
    tone: "success.main",
    label: "Completed · 15 days",
    fill: 1,
    startLabel: "Nov 24",
    endLabel: "Dec 8",
  });
});

test("sprintTimeline stops the bar on the day an early or cancelled sprint ended", () => {
  const early = sprintTimeline(ended(3), NOW);
  assert.equal(early.label, "Completed early on Dec 3 · day 10 of 15");
  assert.equal(early.fill, 10 / 15);
  assert.equal(early.endLabel, "Planned end Dec 8");

  const cancelled = sprintTimeline(ended(3, { status: "CANCELLED" }), NOW);
  assert.equal(cancelled.label, "Cancelled on Dec 3 · day 10 of 15");
  assert.equal(cancelled.tone, "text.secondary");
  assert.equal(cancelled.endLabel, "Planned end Dec 8");
});

test("sprintTimeline counts the days after the planned end", () => {
  const late = sprintTimeline(ended(10), NOW);
  assert.equal(late.label, "Completed on Dec 10 · 2 days late");
  assert.equal(late.fill, 1);
  assert.equal(late.endLabel, "Dec 8");
  assert.equal(sprintTimeline(ended(9, { status: "CANCELLED" }), NOW).label, "Cancelled on Dec 9 · 1 day late");
});

test("sprintTimeline uses the user's own day for the moment it ended", () => {
  // half past midnight here is still the day before in UTC east of Greenwich
  const sprint = ended(4, { completedAt: new Date(2026, 11, 4, 0, 30).toISOString() });
  assert.equal(sprintTimeline(sprint, NOW).label, "Completed early on Dec 4 · day 11 of 15");
});

test("sprintTimeline handles a one-day sprint, an end before the start and another year", () => {
  const oneDay = { ...ended(8), startDate: "2026-12-08" };
  assert.equal(sprintTimeline(oneDay, NOW).label, "Completed · 1 day");
  assert.equal(sprintTimeline(ended(8, { completedAt: "2026-11-20T12:00:00Z" }), NOW).fill, 1 / 15);
  assert.equal(sprintTimeline(ended(8), new Date(2027, 0, 5)).startLabel, "Nov 24, 2026");
});

test("sprintTimeline is null without all three dates", () => {
  assert.equal(sprintTimeline(ended(8, { completedAt: null }), NOW), null);
  assert.equal(sprintTimeline(ended(8, { startDate: null }), NOW), null);
  assert.equal(sprintTimeline(ended(8, { endDate: "2026-11-01" }), NOW), null);
  assert.equal(sprintTimeline(ended(8, { completedAt: "not a date" }), NOW), null);
  assert.equal(sprintTimeline(null, NOW), null);
});

test("columnItems keeps one column, oldest first, without changing the list", () => {
  const items = [card(3), card(1), card(2, { column: "IDEAS" })];
  assert.deepEqual(columnItems(items, "TO_IMPROVE").map((i) => i.id), [1, 3]);
  assert.deepEqual(columnItems(items, "WENT_WELL"), []);
  assert.deepEqual(columnItems(undefined, "IDEAS"), []);
  assert.deepEqual(items.map((i) => i.id), [3, 1, 2]);
});

test("columnItems by votes puts the most votes first, ties oldest first", () => {
  const items = [card(1, { voteCount: 1 }), card(3, { voteCount: 4 }), card(2, { voteCount: 4 })];
  assert.deepEqual(columnItems(items, "TO_IMPROVE", { byVotes: true }).map((i) => i.id), [2, 3, 1]);
});

test("columnItems orders cards made at the same moment by id", () => {
  const createdAt = "2026-11-26T10:00:00Z";
  assert.deepEqual(columnItems([card(2, { createdAt }), card(1, { createdAt })], "TO_IMPROVE").map((i) => i.id), [1, 2]);
});

test("replaceItem adds a new card at the end and an edited one in its place", () => {
  assert.deepEqual(replaceItem(retro(), card(3)).items.map((i) => i.id), [1, 2, 3]);
  const edited = replaceItem(retro(), card(1, { editedAt: "2026-11-26T11:00:00Z" }));
  assert.deepEqual(edited.items.map((i) => i.id), [1, 2]);
  assert.equal(edited.items[0].editedAt, "2026-11-26T11:00:00Z");
});

test("removeItem gives the caller's vote back and keeps the action without its card", () => {
  const before = retro({
    votesLeft: 1,
    items: [card(1, { votedByMe: true, voteCount: 2 }), card(2)],
    actions: [{ id: 3, itemId: 1 }, { id: 4, itemId: 2 }],
  });
  const after = removeItem(before, 1);
  assert.deepEqual(after.items.map((i) => i.id), [2]);
  assert.equal(after.votesLeft, 2);
  assert.deepEqual(after.actions, [{ id: 3, itemId: null }, { id: 4, itemId: 2 }]);
});

test("removeItem gives nothing back for a card the caller didn't vote on, and never more than the limit", () => {
  assert.equal(removeItem(retro(), 1).votesLeft, 2);
  assert.equal(removeItem(retro({ votesLeft: 3, items: [card(1, { votedByMe: true })] }), 1).votesLeft, 3);
  const same = retro();
  assert.equal(removeItem(same, 99), same);
});

test("applyVote takes the card's votes and the remaining votes from the answer", () => {
  const after = applyVote(retro(), { itemId: 2, voteCount: 5, votedByMe: true, votesLeft: 1 });
  assert.equal(after.votesLeft, 1);
  assert.equal(after.items[1].voteCount, 5);
  assert.equal(after.items[1].votedByMe, true);
  assert.equal(after.items[0].voteCount, 0);
});

test("canToggleVote needs a vote left, except to take the own vote back", () => {
  assert.equal(canToggleVote(card(1), 1), true);
  assert.equal(canToggleVote(card(1), 0), false);
  assert.equal(canToggleVote(card(1, { votedByMe: true }), 0), true);
  assert.equal(canToggleVote(card(1, { votedByMe: true }), 2), true);
});

test("votesText counts in words", () => {
  assert.equal(votesText(0), "0 votes");
  assert.equal(votesText(1), "1 vote");
  assert.equal(votesText(4), "4 votes");
});

test("actionTitle is the card's text on one line", () => {
  assert.equal(actionTitle(doc("Time-box  stand-ups", "to 15 minutes")), "Time-box stand-ups to 15 minutes");
  assert.equal(actionTitle(null), "");
});

test("actionTitle is at most 255 characters and never ends in half an emoji", () => {
  assert.equal(actionTitle(doc("a".repeat(300))).length, 255);
  assert.equal(actionTitle(doc(`${"a".repeat(254)}😀`)), "a".repeat(254));
});

test("actionTitle names mentioned people as they're called now", () => {
  const body = JSON.stringify({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: "Ask " }, { type: "mention", attrs: { id: "7", label: "old name", kind: "user" } }],
      },
    ],
  });
  assert.equal(actionTitle(body, [{ kind: "user", id: 7, name: "Ada Lovelace" }]), "Ask @Ada Lovelace");
  // not among the mentions: the stored name
  assert.equal(actionTitle(body, []), "Ask @old name");
});

test("addAction puts a new action last, and only once", () => {
  const before = retro({ actions: [{ id: 3 }, { id: 4 }] });
  assert.deepEqual(addAction(before, { id: 5 }).actions, [{ id: 3 }, { id: 4 }, { id: 5 }]);
  assert.deepEqual(addAction(before, { id: 4, itemId: 1 }).actions, [{ id: 3 }, { id: 4, itemId: 1 }]);
  assert.deepEqual(before.actions, [{ id: 3 }, { id: 4 }]);
});

test("actionCreatedText says where the task went", () => {
  assert.equal(actionCreatedText({ task: { key: "MOB-61", sprintName: null } }), "MOB-61 was created in the backlog.");
  assert.equal(actionCreatedText({ task: { key: "MOB-61", sprintName: "MOB Sprint 4" } }), "MOB-61 was created in MOB Sprint 4.");
});

test("validateRetroAction requires a title, an owner and a chosen sprint", () => {
  assert.deepEqual(validateRetroAction(EMPTY_RETRO_ACTION), { title: "Title is required", ownerId: "Choose an owner" });
  const valid = { title: "Shorter stand-ups", owner: { userId: 31 }, destination: "backlog", sprintId: "" };
  assert.deepEqual(validateRetroAction(valid), {});
  assert.deepEqual(validateRetroAction({ ...valid, destination: "sprint" }), { sprintId: "Choose a sprint" });
  assert.deepEqual(validateRetroAction({ ...valid, destination: "sprint", sprintId: 44 }), {});
  assert.deepEqual(validateRetroAction({ ...valid, title: "a".repeat(256) }), { title: "Use at most 255 characters" });
});

test("retroActionRequest sends the card and the sprint only when there is one", () => {
  const values = { title: " Shorter stand-ups ", owner: { userId: 31 }, destination: "backlog", sprintId: 44 };
  assert.deepEqual(retroActionRequest(values), { title: "Shorter stand-ups", ownerId: 31 });
  assert.deepEqual(retroActionRequest({ ...values, destination: "sprint", sprintId: "44" }, 512), {
    title: "Shorter stand-ups",
    ownerId: 31,
    itemId: 512,
    sprintId: 44,
  });
});
