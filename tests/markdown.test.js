import test from "node:test";
import assert from "node:assert/strict";
import { markdownToText, parseInline, parseMarkdown, safeHref, taskLinksFromSources } from "../src/utils/markdown.js";

const text = (t) => ({ type: "text", text: t });

test("safeHref keeps app paths and http(s) URLs only", () => {
  assert.deepEqual(safeHref("/workspaces/7/projects/12/tasks/42"), { href: "/workspaces/7/projects/12/tasks/42", external: false });
  assert.deepEqual(safeHref("https://example.com/a?b=1"), { href: "https://example.com/a?b=1", external: true });
  assert.deepEqual(safeHref("http://example.com"), { href: "http://example.com", external: true });
  for (const bad of ["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,<b>x</b>", "file:///etc/passwd",
    "//evil.com", "/\\evil.com", "ftp://x.org", "mailto:a@b.c", "", "https://", "relative/path", "/a b"]) {
    assert.equal(safeHref(bad), null, bad);
  }
});

test("raw HTML and scripts stay text", () => {
  const blocks = parseMarkdown('Hello <script>alert("x")</script> <img src=x onerror=alert(1)>');
  assert.deepEqual(blocks, [{ type: "paragraph", children: [text('Hello <script>alert("x")</script> <img src=x onerror=alert(1)>')] }]);
});

test("paragraphs, bold, italic, code", () => {
  const blocks = parseMarkdown("First **bold** and *it* and `x<y`\nsame paragraph\n\nSecond");
  assert.equal(blocks.length, 2);
  assert.deepEqual(blocks[0].children, [
    text("First "),
    { type: "bold", children: [text("bold")] },
    text(" and "),
    { type: "italic", children: [text("it")] },
    text(" and "),
    { type: "code", text: "x<y" },
    text("\nsame paragraph"),
  ]);
  assert.deepEqual(blocks[1].children, [text("Second")]);
});

test("bullet and numbered lists", () => {
  const blocks = parseMarkdown("Overdue:\n- MOB-1\n* MOB-2\n\n3. one\n4. two\n  continued");
  assert.deepEqual(blocks.map((b) => b.type), ["paragraph", "list", "list"]);
  assert.equal(blocks[1].ordered, false);
  assert.deepEqual(blocks[1].items, [[text("MOB-1")], [text("MOB-2")]]);
  assert.equal(blocks[2].ordered, true);
  assert.equal(blocks[2].start, 3);
  assert.deepEqual(blocks[2].items[1], [text("two continued")]);
});

test("headings become bold paragraphs", () => {
  assert.deepEqual(parseMarkdown("## Risks"), [{ type: "paragraph", children: [{ type: "bold", children: [text("Risks")] }] }]);
});

test("links: safe ones kept, unsafe ones keep only their words", () => {
  assert.deepEqual(parseInline("see [the board](/workspaces/1/projects/2/board)"), [
    text("see "),
    { type: "link", href: "/workspaces/1/projects/2/board", external: false, children: [text("the board")] },
  ]);
  assert.ok(parseInline("[click](javascript:alert(1))").every((n) => n.type === "text"));
  assert.deepEqual(parseInline("docs: https://example.com/x."), [
    text("docs: "),
    { type: "link", href: "https://example.com/x", external: true, children: [text("https://example.com/x")] },
    text("."),
  ]);
});

test("task keys link only when a TASK source names them", () => {
  const links = taskLinksFromSources([
    { type: "TASK", id: 42, label: "MOB-42 Login page", link: "/workspaces/7/projects/12/tasks/42" },
    { type: "SPRINT", id: 3, label: "MOB-9 looks like a key", link: "/x" },
    { type: "TASK", id: 43, label: "no key here", link: "/y" },
  ]);
  assert.deepEqual(links, { "MOB-42": "/workspaces/7/projects/12/tasks/42" });
  const nodes = parseInline("MOB-42 is late, MOB-99 is unknown", links);
  assert.deepEqual(nodes, [
    { type: "link", href: "/workspaces/7/projects/12/tasks/42", external: false, children: [text("MOB-42")] },
    text(" is late, MOB-99 is unknown"),
  ]);
  // not inside an existing link
  const inLink = parseInline("[MOB-42 page](https://example.com)", links);
  assert.deepEqual(inLink, [{ type: "link", href: "https://example.com", external: true, children: [text("MOB-42 page")] }]);
});

test("a link function can refuse a source", () => {
  assert.deepEqual(taskLinksFromSources([{ type: "TASK", label: "A-1 x", link: "javascript:1" }], () => null), {});
});

test("markdownToText drops the signs", () => {
  assert.equal(markdownToText("**Late**: [MOB-1](/a)\n\n- one\n- two"), "Late: MOB-1\n\n- one\n- two");
  assert.equal(markdownToText(""), "");
  assert.deepEqual(parseMarkdown(null), []);
});
