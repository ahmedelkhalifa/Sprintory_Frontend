import test from "node:test";
import assert from "node:assert/strict";
import {
  assistantNotices, barValue, formatTokens, limitChanged, limitFieldText, monthLabel, parseLimit, settingsRequest,
  usageTone, usedPercent,
} from "../src/utils/assistant.js";
import { AI_ERROR_CODES, errorMessage, isAiError } from "../src/utils/apiError.js";
import { auditSentence, visibleChanges } from "../src/utils/audit.js";
import { AUDIT_ACTIONS } from "../src/constants/audit.js";

const settings = {
  enabled: true, monthlyTokenLimit: 400000, effectiveLimit: 400000, maximumLimit: 1000000,
  usedTokens: 152340, serverLimitReached: false, available: true, month: "2026-12",
};

test("tokens and the month read like text", () => {
  assert.equal(formatTokens(152340), "152,340");
  assert.equal(formatTokens(null), "0");
  assert.equal(monthLabel("2026-12"), "December 2026");
  assert.equal(monthLabel("2027-01"), "January 2027");
  assert.equal(monthLabel("nonsense"), "");
});

test("usage: percent is whole and not capped, the bar is", () => {
  assert.equal(usedPercent(152340, 400000), 38);
  assert.equal(usedPercent(399999, 400000), 99); // never rounds up to a full limit
  assert.equal(usedPercent(440000, 400000), 110);
  assert.equal(usedPercent(5, 0), 0);
  assert.equal(barValue(440000, 400000), 100);
  assert.equal(barValue(0, 400000), 0);
});

test("the bar turns amber from 80% and red at the limit", () => {
  assert.equal(usageTone(100, 1000), "primary");
  assert.equal(usageTone(800, 1000), "warning");
  assert.equal(usageTone(999, 1000), "warning");
  assert.equal(usageTone(1000, 1000), "error");
  assert.equal(usageTone(1200, 1000), "error");
});

test("the limit field: empty is the maximum, otherwise a whole number up to it", () => {
  assert.deepEqual(parseLimit("", 1000000), { value: null, error: "" });
  assert.deepEqual(parseLimit("  ", 1000000), { value: null, error: "" });
  assert.deepEqual(parseLimit(" 400000 ", 1000000), { value: 400000, error: "" });
  assert.deepEqual(parseLimit("1000000", 1000000), { value: 1000000, error: "" });
  assert.equal(parseLimit("1000001", 1000000).error, "The limit cannot be above 1000000 tokens.");
  for (const bad of ["0", "-5", "1.5", "1e6", "abc", "1,000", "007"]) {
    assert.notEqual(parseLimit(bad, 1000000).error, "", bad);
  }
  // beyond the safe integers it is "above the maximum", never a rounded number
  assert.equal(parseLimit("99999999999999999999", 1000000).value, null);
});

test("the request always carries both fields", () => {
  assert.deepEqual(settingsRequest(false, 400000), { enabled: false, monthlyTokenLimit: 400000 });
  assert.deepEqual(settingsRequest(true, null), { enabled: true, monthlyTokenLimit: null });
  assert.deepEqual(settingsRequest(true, undefined), { enabled: true, monthlyTokenLimit: null });
});

test("the field starts from the saved limit and Save needs a change", () => {
  assert.equal(limitFieldText(settings), "400000");
  assert.equal(limitFieldText({ ...settings, monthlyTokenLimit: null }), "");
  assert.equal(limitChanged("400000", settings), false);
  assert.equal(limitChanged(" 400000 ", settings), false);
  assert.equal(limitChanged("300000", settings), true);
  assert.equal(limitChanged("", { ...settings, monthlyTokenLimit: null }), false);
  assert.equal(limitChanged("", settings), true);
});

test("notices: not configured, server limit, workspace limit", () => {
  assert.deepEqual(assistantNotices(settings), []);
  assert.deepEqual(assistantNotices(null), []);
  assert.deepEqual(assistantNotices({ ...settings, available: false }).map((n) => n.key), ["unavailable"]);
  assert.deepEqual(assistantNotices({ ...settings, serverLimitReached: true }).map((n) => n.key), ["server"]);
  assert.deepEqual(assistantNotices({ ...settings, usedTokens: 400000 }).map((n) => n.key), ["workspace"]);
  // one warning, not two, when both limits are used up
  assert.deepEqual(
    assistantNotices({ ...settings, serverLimitReached: true, usedTokens: 400000, available: false }).map((n) => n.key),
    ["unavailable", "server"],
  );
});

test("the four AI codes have one shared text each, and are recognised", () => {
  const err = (code) => ({ response: { data: { code, message: "backend text" } } });
  assert.deepEqual(AI_ERROR_CODES, ["AI_UNAVAILABLE", "AI_DISABLED", "AI_RATE_LIMIT", "AI_BUDGET_EXCEEDED"]);
  for (const code of AI_ERROR_CODES) {
    assert.equal(isAiError(err(code)), true, code);
    assert.notEqual(errorMessage(err(code)), "backend text", code);
  }
  assert.equal(isAiError(err("CONFLICT")), false);
  assert.equal(isAiError(new Error("offline")), false);
  assert.match(errorMessage(err("AI_DISABLED")), /Ask a workspace admin to turn it on/);
  assert.equal(errorMessage(err("AI_RATE_LIMIT")), "You have sent too many questions. Try again later.");
  assert.equal(errorMessage(err("AI_BUDGET_EXCEEDED")), "This month's assistant budget is used up.");
  // a page's own override still wins
  assert.equal(errorMessage(err("AI_UNAVAILABLE"), undefined, { AI_UNAVAILABLE: "Later." }), "Later.");
});

const auditEntry = (changes) => ({
  id: 1, occurredAt: "2026-12-17T09:00:00Z", action: "AI_SETTINGS_UPDATED", area: "WORKSPACE",
  actor: { id: 5, name: "Ada Lovelace", email: "ada@example.com" },
  target: { type: "WORKSPACE", id: 7, name: "Acme" }, project: null, changes,
});

test("AI_SETTINGS_UPDATED is a known workspace action", () => {
  assert.equal(AUDIT_ACTIONS.AI_SETTINGS_UPDATED.area, "WORKSPACE");
});

test("the token limit is shown in the audit log although its name contains 'token'", () => {
  const changes = visibleChanges(auditEntry([{ field: "monthlyTokenLimit", oldValue: "1000000", newValue: "400000" }]));
  assert.equal(changes.length, 1);
  assert.equal(changes[0].label, "Monthly token limit");
  assert.equal(changes[0].oldText, "1,000,000");
  assert.equal(changes[0].newText, "400,000");
  // other token-like fields are still dropped
  assert.equal(visibleChanges(auditEntry([{ field: "accessToken", oldValue: "a", newValue: "b" }])).length, 0);
});

test("the audit sentence says what the admin changed", () => {
  const sentence = (changes) => auditSentence(auditEntry(changes));
  assert.equal(sentence([{ field: "enabled", oldValue: "true", newValue: "false" }]), "Ada Lovelace turned the assistant off");
  assert.equal(sentence([{ field: "enabled", oldValue: "false", newValue: "true" }]), "Ada Lovelace turned the assistant on");
  assert.equal(
    sentence([{ field: "monthlyTokenLimit", oldValue: "1000000", newValue: "400000" }]),
    "Ada Lovelace changed the monthly token limit from 1,000,000 to 400,000",
  );
  assert.equal(
    sentence([{ field: "monthlyTokenLimit", oldValue: null, newValue: "400000" }]),
    "Ada Lovelace set the monthly token limit to 400,000",
  );
  assert.equal(
    sentence([{ field: "monthlyTokenLimit", oldValue: "400000", newValue: null }]),
    "Ada Lovelace reset the monthly token limit to the maximum",
  );
  assert.equal(
    sentence([
      { field: "enabled", oldValue: "false", newValue: "true" },
      { field: "monthlyTokenLimit", oldValue: "400000", newValue: "300000" },
    ]),
    "Ada Lovelace turned the assistant on and changed the monthly token limit from 400,000 to 300,000",
  );
  assert.equal(sentence([]), "Ada Lovelace changed the assistant settings");
});
