import test from "node:test";
import assert from "node:assert/strict";
import {
  attachResultText,
  attachableSprints,
  deleteFileMessage,
  fileUpdateRequest,
  taskKeysText,
  usedInText,
  validateFileEdit,
} from "../src/utils/projectFile.js";

const file = { id: 41, fileName: "Brand guidelines.pdf", description: "Colours", attachedTaskCount: 3 };

test("usedInText counts tasks, empty for none", () => {
  assert.equal(usedInText(0), "");
  assert.equal(usedInText(1), "1 task");
  assert.equal(usedInText(3), "3 tasks");
});

test("attachableSprints keeps planned and active sprints", () => {
  const sprints = [{ id: 1, status: "ACTIVE" }, { id: 2, status: "PLANNED" }, { id: 3, status: "COMPLETED" }, { id: 4, status: "CANCELLED" }];
  assert.deepEqual(attachableSprints(sprints).map((s) => s.id), [1, 2]);
  assert.deepEqual(attachableSprints(), []);
});

test("attachResultText says what happened", () => {
  assert.equal(attachResultText({ attached: 2, alreadyAttached: 1 }), "Attached to 2 tasks (1 already had it).");
  assert.equal(attachResultText({ attached: 1, alreadyAttached: 0 }), "Attached to 1 task.");
  assert.equal(attachResultText({ attached: 0, alreadyAttached: 1 }), "That task already had this file.");
  assert.equal(attachResultText({ attached: 0, alreadyAttached: 4 }), "All 4 tasks already had this file.");
  assert.equal(attachResultText({ attached: 0, alreadyAttached: 0 }), "There were no tasks to attach it to.");
});

test("validateFileEdit needs a name and keeps the limits", () => {
  assert.deepEqual(validateFileEdit({ fileName: " x ", description: "" }), {});
  assert.ok(validateFileEdit({ fileName: "  ", description: "" }).fileName);
  assert.ok(validateFileEdit({ fileName: "a".repeat(256), description: "" }).fileName);
  assert.ok(validateFileEdit({ fileName: "a", description: "b".repeat(501) }).description);
});

test("fileUpdateRequest sends only what changed, and clears an emptied description", () => {
  assert.deepEqual(fileUpdateRequest(file, { fileName: "Brand guidelines.pdf", description: "Colours" }), {});
  assert.deepEqual(fileUpdateRequest(file, { fileName: " Brand 2027 ", description: "Colours" }), { fileName: "Brand 2027" });
  assert.deepEqual(fileUpdateRequest(file, { fileName: "Brand guidelines.pdf", description: " " }), { clearDescription: true });
  assert.deepEqual(fileUpdateRequest({ ...file, description: null }, { fileName: file.fileName, description: "New" }), { description: "New" });
  assert.deepEqual(fileUpdateRequest({ ...file, description: null }, { fileName: file.fileName, description: "" }), {});
});

test("taskKeysText lists keys and cuts after five", () => {
  const tasks = (n) => Array.from({ length: n }, (_, i) => ({ key: `SP-${i + 1}` }));
  assert.equal(taskKeysText(tasks(1)), "SP-1");
  assert.equal(taskKeysText(tasks(3)), "SP-1, SP-2 and SP-3");
  assert.equal(taskKeysText(tasks(7)), "SP-1, SP-2, SP-3, SP-4, SP-5 and 2 more");
});

test("deleteFileMessage names the tasks that lose the file", () => {
  assert.match(deleteFileMessage({ ...file, attachedTaskCount: 0 }, null), /deleted from the project for everyone\. This can't be undone/);
  assert.match(deleteFileMessage(file, null), /attached to 3 tasks and will be removed from them too/);
  assert.match(deleteFileMessage(file, [{ key: "SP-1" }]), /attached to 1 task \(SP-1\) and will be removed from it too/);
});
