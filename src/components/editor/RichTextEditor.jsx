import { Fragment, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useLatched } from "../../hooks/useLatched";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { alpha } from "@mui/material/styles";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatUnderlinedIcon from "@mui/icons-material/FormatUnderlined";
import StrikethroughSIcon from "@mui/icons-material/StrikethroughS";
import CodeIcon from "@mui/icons-material/Code";
import FormatListBulletedIcon from "@mui/icons-material/FormatListBulleted";
import FormatListNumberedIcon from "@mui/icons-material/FormatListNumbered";
import FormatQuoteIcon from "@mui/icons-material/FormatQuote";
import LinkIcon from "@mui/icons-material/Link";
import { richTextExtensions } from "./richTextExtensions";
import { richTextSx } from "./richTextSx";
import { safeHref, toDoc } from "../../utils/richText";
import { IS_MAC } from "../../utils/platform";
import { hoverTransition, pressable } from "../../theme/motion";

// the toolbar in three groups: text, inline, blocks. "link" has no `run`: it opens the link window.
const TOOL_GROUPS = [
  [
    { mark: "bold", label: "Bold", Icon: FormatBoldIcon, run: (chain) => chain.toggleBold() },
    { mark: "italic", label: "Italic", Icon: FormatItalicIcon, run: (chain) => chain.toggleItalic() },
    { mark: "underline", label: "Underline", Icon: FormatUnderlinedIcon, run: (chain) => chain.toggleUnderline() },
    { mark: "strike", label: "Strikethrough", Icon: StrikethroughSIcon, run: (chain) => chain.toggleStrike() },
  ],
  [
    { mark: "code", label: "Inline code", Icon: CodeIcon, run: (chain) => chain.toggleCode() },
    { mark: "link", label: "Link", Icon: LinkIcon },
  ],
  [
    { mark: "bulletList", label: "Bulleted list", Icon: FormatListBulletedIcon, run: (chain) => chain.toggleBulletList() },
    { mark: "orderedList", label: "Numbered list", Icon: FormatListNumberedIcon, run: (chain) => chain.toggleOrderedList() },
    { mark: "blockquote", label: "Quote", Icon: FormatQuoteIcon, run: (chain) => chain.toggleBlockquote() },
  ],
];
const MARKS = TOOL_GROUPS.flat().map((tool) => tool.mark);

// a quiet 28px tool: gray until hovered, ink on a light tint while its format is on (not blue: blue is for actions)
const TOOL_SX = {
  width: 28,
  height: 28,
  borderRadius: "6px",
  color: "text.secondary",
  ...pressable(0.92, hoverTransition("background-color", "color")),
  "&:hover": { bgcolor: "action.hover", color: "text.primary" },
  "&[aria-pressed='true']": { bgcolor: "action.selected", color: "text.primary" },
  "& .MuiSvgIcon-root": { fontSize: 18 },
};

// a key cap in the shortcut hint
const Key = ({ children }) => (
  <Box
    component="kbd"
    sx={{
      px: 0.5,
      minWidth: 18,
      textAlign: "center",
      borderRadius: "4px",
      border: 1,
      borderColor: "divider",
      borderBottomWidth: 2,
      bgcolor: "background.paper",
      fontFamily: "inherit",
      fontSize: 11,
      lineHeight: "16px",
    }}
  >
    {children}
  </Box>
);

// "Insert link": http, https and mailto only (the backend refuses the rest); an empty address removes the link
const LinkDialog = ({ open = true, initial, onApply, onClose }) => {
  const [href, setHref] = useState(initial);
  const [error, setError] = useState("");

  const apply = () => {
    const value = href.trim();
    if (value && !safeHref(value)) {
      setError("Use an http, https or mailto address.");
      return;
    }
    onApply(value ? safeHref(value) : "");
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Insert link</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          size="small"
          margin="dense"
          label="Address"
          placeholder="https://"
          value={href}
          error={Boolean(error)}
          helperText={error || "Leave it empty to remove the link."}
          onChange={(e) => {
            setHref(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button onClick={apply} variant="contained">
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * The rich-text editor for task descriptions, comments and the project chat (TipTap, backend mentions-docs.md):
 * a toolbar, @mentions of this project's people and teams (`projectId`), Ctrl/⌘+Enter for `onSubmit`.
 * `value` is only the starting content (a JSON string, a document, an old plain text or nothing); every change
 * calls `onChange(doc)` with the document (richTextValue(doc) turns it into what a form sends). `ref` gives
 * { clear(), focus() }, e.g. to empty a comment box after posting. `error` outlines it in red.
 * The writing comes first and the tools sit under it, like a composer; with `onSubmit`, a "Ctrl ↵ to save" hint
 * (`submitHint`: "to send" in the chat) shows at the bottom right while the box has the focus.
 */
const RichTextEditor = ({
  ref,
  value,
  onChange,
  onSubmit,
  submitHint = "to save",
  projectId,
  placeholder = "",
  disabled = false,
  autoFocus = false,
  minHeight = 96,
  error = false,
  ariaLabel = "Text",
}) => {
  const [link, setLink] = useState(null); // the link dialog's starting address while it is open
  const shownLink = useLatched(link); // kept a moment after closing, so the window can play its close
  // the editor is created once (per project): it calls the latest callbacks through this ref
  const callbacks = useRef({ onChange, onSubmit });
  useEffect(() => {
    callbacks.current = { onChange, onSubmit };
  });

  const editor = useEditor(
    {
      extensions: richTextExtensions({ projectId, placeholder }),
      content: toDoc(value),
      editable: !disabled,
      autofocus: autoFocus ? "end" : false,
      editorProps: {
        attributes: { "aria-label": ariaLabel, "aria-multiline": "true", role: "textbox" },
        handleKeyDown: (_view, event) => {
          const submit = callbacks.current.onSubmit;
          if (submit && event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            submit();
            return true;
          }
          return false;
        },
      },
      onUpdate: ({ editor: current }) => callbacks.current.onChange?.(current.getJSON()),
    },
    // a new project means other people to mention
    [projectId],
  );

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  useImperativeHandle(
    ref,
    () => ({
      clear: () => editor?.commands.clearContent(true),
      focus: () => editor?.commands.focus("end"),
    }),
    [editor],
  );

  // TipTap 3 doesn't re-render on every keystroke: read the active marks for the toolbar this way
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      Object.fromEntries(MARKS.map((mark) => [mark, current?.isActive(mark) ?? false])),
  });

  const applyLink = (href) => {
    const chain = editor.chain().focus().extendMarkRange("link");
    (href ? chain.setLink({ href }) : chain.unsetLink()).run();
    setLink(null);
  };

  return (
    <Box
      sx={(theme) => {
        const ring = error ? theme.palette.error.main : theme.palette.primary.main;
        return {
          // a field like the others: paper, hairline, darker on hover; focus adds a soft ring around the blue border
          borderRadius: "6px",
          border: 1,
          borderColor: error ? "error.main" : "divider",
          bgcolor: "background.paper",
          overflow: "hidden",
          opacity: disabled ? 0.7 : 1,
          transition: hoverTransition("border-color", "box-shadow"),
          ...(!disabled && { "&:hover:not(:focus-within)": { borderColor: error ? "error.main" : "text.disabled" } }),
          "&:focus-within": { borderColor: ring, boxShadow: `0 0 0 3px ${alpha(ring, 0.16)}` },
          "&:focus-within .rte-hint": { opacity: 1 },
        };
      }}
    >
      <Box
        sx={(theme) => ({
          ...richTextSx(theme),
          "& .tiptap": {
            minHeight,
            maxHeight: 360,
            overflowY: "auto",
            px: 1.75,
            pt: 1.5,
            pb: 0.75,
            outline: "none",
            caretColor: theme.palette.primary.main,
            scrollbarWidth: "thin",
            scrollbarColor: `${theme.palette.divider} transparent`,
          },
          // the Placeholder extension marks the empty first paragraph
          "& .tiptap p.is-editor-empty:first-of-type::before": {
            content: "attr(data-placeholder)",
            color: "text.disabled",
            float: "left",
            height: 0,
            pointerEvents: "none",
          },
          "& .tiptap .ProseMirror-selectednode": { outline: `2px solid ${alpha(theme.palette.primary.main, 0.4)}` },
        })}
      >
        <EditorContent editor={editor} />
      </Box>

      {/* the tools under the writing, in three groups, and the shortcut on the right */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 0.75, pb: 0.75, pt: 0.25 }}>
        <Box role="toolbar" aria-label="Formatting" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 0.25 }}>
          {TOOL_GROUPS.map((group, g) => (
            <Fragment key={g}>
              {g > 0 && <Box aria-hidden sx={{ width: "1px", height: 16, mx: 0.75, bgcolor: "divider" }} />}
              {group.map(({ mark, label, Icon, run }) => (
                <Tooltip key={mark} title={label}>
                  <span>
                    <IconButton
                      aria-label={label}
                      aria-pressed={Boolean(active?.[mark])}
                      disabled={disabled || !editor}
                      onClick={() =>
                        run ? run(editor.chain().focus()).run() : setLink(editor.getAttributes("link").href ?? "")
                      }
                      sx={TOOL_SX}
                    >
                      <Icon />
                    </IconButton>
                  </span>
                </Tooltip>
              ))}
            </Fragment>
          ))}
        </Box>
        {onSubmit && !disabled && (
          <Typography
            className="rte-hint"
            variant="caption"
            color="text.secondary"
            aria-hidden
            sx={{
              ml: "auto",
              display: { xs: "none", sm: "inline-flex" },
              alignItems: "center",
              gap: 0.5,
              whiteSpace: "nowrap",
              opacity: 0,
              transition: hoverTransition("opacity"),
            }}
          >
            <Key>{IS_MAC ? "⌘" : "Ctrl"}</Key>
            <Key>↵</Key>
            {submitHint}
          </Typography>
        )}
      </Box>

      {shownLink !== null && <LinkDialog open={link !== null} initial={shownLink} onApply={applyLink} onClose={() => setLink(null)} />}
    </Box>
  );
};

export default RichTextEditor;
