import test from "node:test";
import assert from "node:assert/strict";
import {
  EXPORT_RATE_LIMITED,
  EXPORT_TOO_LARGE,
  exportErrorMessage,
  exportFileName,
  exportParams,
  extensionFor,
  fallbackFileName,
  fileNameFromDisposition,
  isErrorBody,
  safeFileStem,
  withoutPaging,
} from "../src/utils/reportExport.js";

const failed = (status, data) => ({ response: { status, data } });

test("the limits get the story's texts; anything else the server's message", () => {
  assert.equal(exportErrorMessage(failed(413, { message: "Payload too large" })), EXPORT_TOO_LARGE);
  assert.equal(exportErrorMessage(failed(429, {})), EXPORT_RATE_LIMITED);
  assert.equal(exportErrorMessage(failed(400, { code: "BAD_REQUEST", message: "Unknown format 'xlsx'." })), "Unknown format 'xlsx'.");
  assert.equal(exportErrorMessage(failed(403, {})), "You don't have access to this report.");
  assert.equal(exportErrorMessage(failed(500, "<html>oops</html>")), "Couldn't export the report. Please try again.");
  assert.equal(exportErrorMessage(new Error("offline")), "Can't reach the server.");
});

test("empty filters are left out, so the backend uses its defaults", () => {
  assert.deepEqual(exportParams({ from: "2026-11-01", to: "2026-11-30", sprintId: "", milestoneId: null, q: undefined, unit: "points" }), {
    from: "2026-11-01",
    to: "2026-11-30",
    unit: "points",
  });
  assert.deepEqual(exportParams(), {});
});

test("file names: the server's name from Content-Disposition, plain or encoded", () => {
  assert.equal(fileNameFromDisposition('attachment; filename="PMP_progress_2026-12-03.pdf"'), "PMP_progress_2026-12-03.pdf");
  assert.equal(fileNameFromDisposition("attachment; filename=PMP_time_2026-12-03.csv"), "PMP_time_2026-12-03.csv");
  assert.equal(
    fileNameFromDisposition("attachment; filename=\"fallback.zip\"; filename*=UTF-8''PMP_sprint-3_2026-12-03.zip"),
    "PMP_sprint-3_2026-12-03.zip",
  );
  assert.equal(fileNameFromDisposition("inline"), null);
  assert.equal(fileNameFromDisposition(undefined), null);
});

test("the extension follows the response type, so the CSV choice can be a ZIP", () => {
  assert.equal(extensionFor("application/pdf", "pdf"), "pdf");
  assert.equal(extensionFor("text/csv; charset=UTF-8", "csv"), "csv");
  assert.equal(extensionFor("application/zip", "csv"), "zip");
  assert.equal(extensionFor("", "csv"), "csv");
});

test("a fallback name in the story's form, with only letters, digits, hyphens and underscores", () => {
  assert.equal(safeFileStem("Ünal's façade / Q4"), "Unal-s-facade-Q4");
  assert.equal(safeFileStem(""), "report");
  assert.equal(fallbackFileName({ projectKey: "PMP", report: "progress", extension: "pdf", today: "2026-12-03" }), "PMP_progress_2026-12-03.pdf");
  assert.equal(
    exportFileName({ disposition: null, contentType: "application/zip", format: "csv", projectKey: "PMP", report: "sprint-3", today: "2026-12-03" }),
    "PMP_sprint-3_2026-12-03.zip",
  );
  // a server name never brings a folder with it
  assert.equal(
    exportFileName({ disposition: 'attachment; filename="../../PMP_time_2026-12-03.csv"', contentType: "text/csv", format: "csv", projectKey: "PMP", report: "time", today: "2026-12-03" }),
    "PMP_time_2026-12-03.csv",
  );
});

test("a JSON body is an error, never a file to save", () => {
  assert.equal(isErrorBody("application/json"), true);
  assert.equal(isErrorBody("application/pdf"), false);
  assert.equal(isErrorBody(undefined), false);
});

test("an export has every matching row: the list's paging is dropped", () => {
  assert.deepEqual(withoutPaging({ from: "2026-11-01", to: "2026-11-30", userId: 7, page: 3, size: 50 }), {
    from: "2026-11-01",
    to: "2026-11-30",
    userId: 7,
  });
});
