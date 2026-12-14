import { useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import RichTextEditor from "../editor/RichTextEditor";
import Key from "../general/Key";
import { RETRO_CARD_MAX, RETRO_ERROR_MESSAGES } from "../../constants/retro";
import { IS_MAC } from "../../utils/platform";
import { docText, richTextValue, toDoc } from "../../utils/richText";

// the counter shows from here on: most cards are a line or two, and it says nothing about them
const COUNT_FROM = RETRO_CARD_MAX * 0.8;

// Writing a card, or editing one (`initial` is its body): the editor, the error, a counter near the limit
// (the shortcut until then), the buttons.
// `onSave(body)` answers an error text or null; a refused text stays in the box. After a new card the box empties,
// ready for the next one. `locked`: the card can't be saved anymore (the retro was closed meanwhile), but what was
// typed stays so it can be copied.
const RetroCardForm = ({
  projectId,
  initial = "",
  saveLabel,
  placeholder = "Write a card.",
  ariaLabel,
  locked = false,
  onSave,
  onCancel,
}) => {
  const editor = useRef(null);
  const [doc, setDoc] = useState(() => toDoc(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const body = richTextValue(doc);
  const length = docText(doc).length;
  const tooLong = length > RETRO_CARD_MAX;
  const message = locked
    ? RETRO_ERROR_MESSAGES.RETRO_CLOSED
    : tooLong
      ? `A card can have at most ${RETRO_CARD_MAX.toLocaleString()} characters.`
      : error;

  const save = async () => {
    if (!body || tooLong || saving || locked) return;
    setSaving(true);
    const failure = await onSave(body);
    setSaving(false);
    setError(failure ?? "");
    if (!failure && !initial) {
      editor.current?.clear();
      editor.current?.focus();
    }
  };

  if (locked && !body) return null;

  return (
    <Box>
      <RichTextEditor
        ref={editor}
        value={initial}
        onChange={(next) => {
          setDoc(next);
          setError("");
        }}
        onSubmit={save}
        // a column is too narrow for it beside the tools: it's under them instead
        submitHint={null}
        projectId={projectId}
        placeholder={`${placeholder} Type @ to mention someone`}
        autoFocus
        error={Boolean(message)}
        ariaLabel={ariaLabel}
        minHeight={64}
      />
      <Typography variant="caption" color="error" role="alert" sx={{ display: "block", mt: message ? 0.5 : 0 }}>
        {message}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1 }}>
        <Box sx={{ flexGrow: 1, display: "flex" }}>
          {length >= COUNT_FROM ? (
            <Typography
              variant="caption"
              sx={{ color: tooLong ? "error.main" : "text.secondary", fontVariantNumeric: "tabular-nums" }}
            >
              {length} / {RETRO_CARD_MAX}
            </Typography>
          ) : (
            !locked && (
              <Typography
                variant="caption"
                aria-hidden
                sx={{ display: { xs: "none", sm: "inline-flex" }, alignItems: "center", gap: 0.5, color: "text.secondary" }}
              >
                <Key>{IS_MAC ? "⌘" : "Ctrl"}</Key>
                <Key>↵</Key>
                to {saveLabel.toLowerCase()}
              </Typography>
            )
          )}
        </Box>
        <Button size="small" color="inherit" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        {!locked && (
          <Button size="small" variant="contained" onClick={save} loading={saving} disabled={!body || tooLong}>
            {saveLabel}
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default RetroCardForm;
