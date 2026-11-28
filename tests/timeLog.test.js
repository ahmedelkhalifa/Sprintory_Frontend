import test from "node:test";
import assert from "node:assert/strict";
import {
  localIsoDate,
  parseDuration,
  timeEntryLabel,
  timeEntryRequest,
  timeEntryValues,
  timeHistoryValue,
  timeTotals,
} from "../src/utils/timeLog.js";
import { formatMinutes } from "../src/utils/format.js";
import { formatMinutes as formatMinutesFromTask } from "../src/utils/task.js";
import { timeEntryFieldErrors, validateTimeEntry } from "../src/utils/validation.js";

test("parseDuration reads the backend doc's formats as minutes", () => {
  assert.equal(parseDuration("1h 30m"), 90);
  assert.equal(parseDuration("90m"), 90);
  assert.equal(parseDuration("2h"), 120);
  assert.equal(parseDuration("1.5h"), 90);
  assert.equal(parseDuration("1h30m"), 90);
  assert.equal(parseDuration("  1H  30M "), 90);
  assert.equal(parseDuration(".5h"), 30);
  assert.equal(parseDuration("0.1h"), 6); // 6.000000000000001 in floating point
  assert.equal(parseDuration("25h"), 1500); // parsed; too long is the validation's to refuse
  assert.equal(parseDuration("0m"), 0);
});

test("parseDuration refuses what isn't a duration, and fractions of a minute", () => {
  for (const text of ["", "   ", null, undefined, "abc", "90", "1.5", "-1h", "1h -30m", "30m 1h", "1.5m", "h", "1 hour"]) {
    assert.equal(parseDuration(text), null, `"${text}"`);
  }
  assert.ok(Number.isNaN(parseDuration("0.01h"))); // 0.6 of a minute: refused, never rounded
  assert.ok(Number.isNaN(parseDuration("1.01h")));
});

test("formatMinutes is the canonical display and still comes from utils/task", () => {
  assert.equal(formatMinutes(90), "1h 30m");
  assert.equal(formatMinutes(60), "1h");
  assert.equal(formatMinutes(20), "20m");
  assert.equal(formatMinutes(0), "0m");
  assert.equal(formatMinutes(null), "");
  assert.equal(formatMinutesFromTask, formatMinutes);
});

test("localIsoDate is the local calendar day, not the UTC one", () => {
  assert.equal(localIsoDate(new Date(2026, 10, 28, 0, 5)), "2026-11-28");
  assert.equal(localIsoDate(new Date(2026, 10, 28, 23, 55)), "2026-11-28");
  assert.equal(localIsoDate(new Date(2026, 0, 5)), "2026-01-05");
});

test("timeEntryValues starts empty on today, or from the entry being edited", () => {
  assert.deepEqual(timeEntryValues(null, "2026-11-28"), { duration: "", workDate: "2026-11-28", note: "" });
  assert.deepEqual(timeEntryValues({ minutes: 90, workDate: "2026-11-27", note: null }, "2026-11-28"), {
    duration: "1h 30m",
    workDate: "2026-11-27",
    note: "",
  });
  // the shown duration reads back as the same minutes
  assert.equal(parseDuration(timeEntryValues({ minutes: 125, workDate: "2026-11-27" }, "").duration), 125);
});

test("timeEntryRequest sends minutes, the day and a trimmed note or null", () => {
  assert.deepEqual(timeEntryRequest({ duration: "1.5h", workDate: "2026-11-28", note: "  Implemented validation " }), {
    workDate: "2026-11-28",
    minutes: 90,
    note: "Implemented validation",
  });
  assert.equal(timeEntryRequest({ duration: "2h", workDate: "2026-11-28", note: "   " }).note, null);
});

test("validateTimeEntry checks the duration, the day and the note", () => {
  const today = "2026-11-28";
  const ok = { duration: "1h 30m", workDate: today, note: "" };
  assert.deepEqual(validateTimeEntry(ok, today), {});
  assert.deepEqual(validateTimeEntry({ ...ok, workDate: "2026-11-01" }, today), {});
  assert.deepEqual(validateTimeEntry({ ...ok, duration: "24h" }, today), {});

  const durationError = (duration) => validateTimeEntry({ ...ok, duration }, today).duration;
  assert.equal(durationError(""), "Enter the time you spent");
  assert.equal(durationError("90"), "Add a unit: 90m or 1.5h");
  assert.equal(durationError("abc"), "Use a time like 1h 30m, 90m or 1.5h");
  assert.match(durationError("0.01h"), /whole minutes/);
  assert.equal(durationError("0m"), "Log at least 1 minute");
  assert.equal(durationError("25h"), "One entry can be at most 24h");
  assert.equal(durationError("24h 1m"), "One entry can be at most 24h");

  const dateError = (workDate) => validateTimeEntry({ ...ok, workDate }, today).workDate;
  assert.equal(dateError(""), "Choose the day you worked");
  assert.equal(dateError("2026-11-29"), "The date can't be in the future");
  assert.equal(dateError("2026-02-30"), "Enter a valid date");
  assert.equal(dateError("28/11/2026"), "Enter a valid date");

  assert.equal(validateTimeEntry({ ...ok, note: "x".repeat(500) }, today).note, undefined);
  assert.equal(validateTimeEntry({ ...ok, note: "x".repeat(501) }, today).note, "Use at most 500 characters");
});

test("timeEntryFieldErrors puts the backend's fields on the window's, with our texts", () => {
  assert.deepEqual(timeEntryFieldErrors({ minutes: "must be less than or equal to 1440", note: "size must be..." }), {
    duration: "One entry is 1 minute to 24h",
    note: "Use at most 500 characters",
  });
  assert.deepEqual(timeEntryFieldErrors(undefined), {});
});

test("timeTotals gives the total and, with subtask time, the breakdown", () => {
  assert.deepEqual(timeTotals({ ownMinutes: 0, subtasksMinutes: 0, totalMinutes: 0 }), { total: "0m", breakdown: "" });
  assert.deepEqual(timeTotals({ ownMinutes: 120, subtasksMinutes: 90, totalMinutes: 210 }), {
    total: "3h 30m",
    breakdown: "Own 2h · subtasks 1h 30m",
  });
  assert.deepEqual(timeTotals({ ownMinutes: 45, subtasksMinutes: 0, totalMinutes: 45 }), { total: "45m", breakdown: "" });
  assert.deepEqual(timeTotals(null), { total: "0m", breakdown: "" });
});

test("timeEntryLabel and timeHistoryValue show dates the way the app does", () => {
  assert.equal(timeEntryLabel({ minutes: 90, workDate: "2026-11-28" }), "1h 30m on Nov 28, 2026");
  assert.equal(timeHistoryValue("2h on 2026-11-27 (note changed)"), "2h on Nov 27, 2026 (note changed)");
  assert.equal(timeHistoryValue(null), "");
});
