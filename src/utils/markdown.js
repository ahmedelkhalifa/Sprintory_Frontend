// The assistant's answers (PMP-199, ai-docs.md §14.5): plain text with simple Markdown, turned into a small tree that
// MarkdownText renders as React elements. Nothing here ever becomes HTML: a "<script>" in an answer stays those
// characters. Supported: paragraphs, "-"/"*" and "1." lists, **bold**, *italic*, `code`, [text](url) and bare
// http(s) URLs. A link is kept only for a path of this app or an absolute http/https URL; anything else (javascript:,
// data:, file:, "//host", ...) shows as its text alone. Task keys ("MOB-42") become links only for tasks the answer's
// own sources name, so a key the model made up stays plain text.

// "/workspaces/…" and the like: one leading slash, no "//", no backslash, no control characters or spaces
const hasControl = (s) => [...s].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);
const isAppPath = (href) => /^\/(?!\/)[^\s\\]*$/.test(href) && !hasControl(href);

const isWebUrl = (href) => {
  if (!/^https?:\/\//i.test(href)) return false;
  try {
    const url = new URL(href);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
};

// { href, external } for a link that may be followed, null for one that may not
export const safeHref = (href) => {
  const value = String(href ?? "").trim();
  if (isAppPath(value)) return { href: value, external: false };
  if (isWebUrl(value)) return { href: value, external: true };
  return null;
};

// TASK sources -> { "MOB-42": "/workspaces/…/tasks/42" }, from the labels the backend wrote ("MOB-42 Login page")
export const taskLinksFromSources = (sources = [], linkOf = (source) => source.link) => {
  const links = {};
  for (const source of sources ?? []) {
    if (source?.type !== "TASK") continue;
    const key = /^([A-Z][A-Z0-9]*-\d+)\b/.exec(String(source.label ?? ""))?.[1];
    const link = linkOf(source);
    if (key && link && !(key in links)) links[key] = link;
  }
  return links;
};

const TASK_KEY = /\b[A-Z][A-Z0-9]*-\d+\b/g;
const BARE_URL = /https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]/g;

// plain text -> text nodes, with known task keys as links
const keyNodes = (text, taskLinks) => {
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(TASK_KEY)) {
    const to = taskLinks[match[0]];
    if (!to) continue;
    if (match.index > last) nodes.push({ type: "text", text: text.slice(last, match.index) });
    nodes.push({ type: "link", href: to, external: false, children: [{ type: "text", text: match[0] }] });
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push({ type: "text", text: text.slice(last) });
  return nodes;
};

// plain text -> nodes, with bare web addresses and known task keys as links
const textNodes = (text, taskLinks) => {
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(BARE_URL)) {
    const safe = safeHref(match[0]);
    if (!safe) continue;
    nodes.push(...keyNodes(text.slice(last, match.index), taskLinks));
    nodes.push({ type: "link", ...safe, children: [{ type: "text", text: match[0] }] });
    last = match.index + match[0].length;
  }
  nodes.push(...keyNodes(text.slice(last), taskLinks));
  return nodes;
};

// neighbouring text nodes join, so a test (and React) sees one string
const joinText = (nodes) =>
  nodes
    .reduce((out, node) => {
      const prev = out[out.length - 1];
      if (node.type === "text" && prev?.type === "text") prev.text += node.text;
      else out.push(node.type === "text" ? { ...node } : node);
      return out;
    }, [])
    .filter((node) => node.type !== "text" || node.text !== "");

// the next inline mark from position i: `code`, **bold**, *italic*, [text](url)
const INLINE = /`([^`\n]+)`|\*\*(.+?)\*\*|(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export const parseInline = (text, taskLinks = {}, { inLink = false } = {}) => {
  const nodes = [];
  let last = 0;
  const plain = (s) => (inLink ? [{ type: "text", text: s }] : textNodes(s, taskLinks));
  for (const match of String(text ?? "").matchAll(INLINE)) {
    const [whole, code, bold, italic, label, href] = match;
    if (match.index > last) nodes.push(...plain(text.slice(last, match.index)));
    if (code !== undefined) nodes.push({ type: "code", text: code });
    else if (bold !== undefined) nodes.push({ type: "bold", children: parseInline(bold, taskLinks, { inLink }) });
    else if (italic !== undefined) nodes.push({ type: "italic", children: parseInline(italic, taskLinks, { inLink }) });
    else {
      const safe = inLink ? null : safeHref(href);
      // no link inside a link, and an unsafe one keeps only its words
      if (safe) nodes.push({ type: "link", ...safe, children: parseInline(label, taskLinks, { inLink: true }) });
      else nodes.push(...parseInline(label, taskLinks, { inLink }));
    }
    last = match.index + whole.length;
  }
  if (last < String(text ?? "").length) nodes.push(...plain(text.slice(last)));
  return joinText(nodes);
};

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
// "# Title" and "**Title**" headings are shown as a bold paragraph: answers are short and in the page's own heading
const HEADING = /^\s*#{1,6}\s+(.*)$/;

// the whole answer -> [{ type: "paragraph", children } | { type: "list", ordered, start, items: [children] }]
export const parseMarkdown = (text, { taskLinks = {} } = {}) => {
  const blocks = [];
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", children: parseInline(paragraph.join("\n"), taskLinks) });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const line of String(text ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const bullet = BULLET.exec(line);
    const numbered = !bullet && NUMBERED.exec(line);
    const heading = !bullet && !numbered && HEADING.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { type: "list", ordered, start: ordered ? Number(numbered[1]) : 1, items: [] };
      }
      list.items.push(parseInline(bullet ? bullet[1] : numbered[2], taskLinks));
    } else if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "paragraph", children: [{ type: "bold", children: parseInline(heading[1], taskLinks) }] });
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else if (list && /^\s{2,}\S/.test(line)) {
      // an indented line continues the list item above
      const items = list.items;
      items[items.length - 1] = joinText([...items[items.length - 1], { type: "text", text: " " }, ...parseInline(line.trim(), taskLinks)]);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
};

// the same answer as plain text (no Markdown signs), e.g. for a screen reader label or a copy
export const markdownToText = (text) =>
  parseMarkdown(text)
    .map((block) => {
      const flat = (nodes) => nodes.map((n) => (n.children ? flat(n.children) : n.text)).join("");
      if (block.type === "paragraph") return flat(block.children);
      return block.items.map((item, i) => `${block.ordered ? `${block.start + i}.` : "-"} ${flat(item)}`).join("\n");
    })
    .join("\n\n");
