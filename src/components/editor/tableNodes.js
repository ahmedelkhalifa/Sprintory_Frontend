import { Node } from "@tiptap/core";
import { tableEditing, goToNextCell } from "@tiptap/pm/tables";

// Rectangular editable tables for imported content. Use the already-installed ProseMirror
// table plugin; no merged cells, resize handles or table-building toolbar in this task.
const cell = (name, tag, role) => Node.create({
  name,
  content: "(paragraph | heading | bulletList | orderedList | blockquote | codeBlock | horizontalRule)+",
  isolating: true,
  tableRole: role,
  addAttributes() {
    // ProseMirror tables expects these defaults even for unmerged, fixed-width cells. A pasted table (Word, Excel, a
    // web page) can carry colspan / rowspan, which the backend refuses: read them as 1, so a merged cell becomes a
    // plain one and the table plugin pads short rows back into a rectangle
    return {
      colspan: { default: 1, rendered: false, parseHTML: () => 1 },
      rowspan: { default: 1, rendered: false, parseHTML: () => 1 },
      colwidth: { default: null, rendered: false },
    };
  },
  parseHTML() { return [{ tag }]; },
  renderHTML() { return [tag, 0]; },
});
const Table = Node.create({
  name: "table",
  group: "block",
  content: "tableRow+",
  isolating: true,
  tableRole: "table",
  extendNodeSchema(extension) {
    const role = { table: "table", tableRow: "row", tableHeader: "header_cell", tableCell: "cell" }[extension.name];
    return role ? { tableRole: role } : {};
  },
  parseHTML() { return [{ tag: "table" }]; },
  renderHTML() { return ["table", ["tbody", 0]]; },
  addProseMirrorPlugins() { return [tableEditing()]; },
  addKeyboardShortcuts() {
    return {
      Tab: () => goToNextCell(1)(this.editor.state, this.editor.view.dispatch),
      "Shift-Tab": () => goToNextCell(-1)(this.editor.state, this.editor.view.dispatch),
    };
  },
});
const Row = Node.create({
  name: "tableRow",
  content: "(tableCell | tableHeader)+",
  tableRole: "row",
  parseHTML() { return [{ tag: "tr" }]; },
  renderHTML() { return ["tr", 0]; },
});
export const TableNodes = [Table, Row, cell("tableHeader", "th", "header_cell"), cell("tableCell", "td", "cell")];
