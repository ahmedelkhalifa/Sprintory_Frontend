import test from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TableMap } from "@tiptap/pm/tables";
import { TableNodes } from "../src/components/editor/tableNodes.js";
import { docText, toDoc } from "../src/utils/richText.js";

const sample = {
  type: "doc", content: [{ type: "table", content: [
    { type: "tableRow", content: [
      { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Field", marks: [{ type: "bold" }] }] }] },
      { type: "tableHeader", content: [{ type: "paragraph", content: [{ type: "text", text: "Value" }] }] },
    ] },
    { type: "tableRow", content: [
      { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "Key" }] }] },
      { type: "tableCell", content: [{ type: "paragraph", content: [{ type: "text", text: "PMP-23", marks: [{ type: "code" }] }] }] },
    ] },
  ] }],
};

test("imported Jira tables survive the editor schema and JSON round trip", () => {
  const schema = getSchema([StarterKit.configure({ heading: { levels: [1, 2, 3] } }), ...TableNodes]);
  const doc = schema.nodeFromJSON(sample);
  doc.check();
  const table = doc.firstChild;
  assert.equal(table.type.spec.tableRole, "table");
  const map = TableMap.get(table);
  assert.equal(map.width, 2);
  assert.equal(map.height, 2);
  assert.equal(map.problems, null);
  assert.equal(docText(toDoc(JSON.stringify(doc.toJSON()))), "Field\nValue\nKey\nPMP-23");
  assert.equal(doc.firstChild.firstChild.firstChild.firstChild.firstChild.marks[0].type.name, "bold");
});

test("a pasted merged cell (colspan / rowspan) is read as a plain cell, which the backend accepts", () => {
  const schema = getSchema([StarterKit, ...TableNodes]);
  // a stand-in for a pasted <td colspan="2" rowspan="3"> (the tests have no DOM)
  const pasted = { getAttribute: (name) => ({ colspan: "2", rowspan: "3" })[name] ?? null };
  for (const type of ["tableCell", "tableHeader"]) {
    const [rule] = schema.nodes[type].spec.parseDOM;
    const attrs = rule.getAttrs(pasted);
    assert.equal(attrs.colspan, 1, type);
    assert.equal(attrs.rowspan, 1, type);
  }
});
