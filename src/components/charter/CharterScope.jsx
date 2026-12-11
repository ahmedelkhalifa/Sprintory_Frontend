import { useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import OverviewSection, { CardAction } from "../projects/overview/OverviewSection";
import { CARD_PX } from "../projects/overview/cardLayout";
import ClampedContent from "../general/ClampedContent";
import RichText from "../editor/RichText";
import RichTextEditor from "../editor/RichTextEditor";
import { updateCharterScope } from "../../api/charterApi";
import { useSubmit } from "../../hooks/useSubmit";
import { CHARTER_ERROR_MESSAGES } from "../../constants/charter";
import { isScopeEmpty, scopeRequest } from "../../utils/charter";
import { richTextValue } from "../../utils/richText";

// 8 lines of the 14px body at line-height 1.6, the same fold as the descriptions
const FOLD_HEIGHT = 180;

// a quiet dot tells the two apart (green for what's delivered, neutral for what isn't): no icons, no red
const PARTS = [
  {
    field: "inScope",
    label: "In scope",
    dot: "success.main",
    empty: "Nothing recorded as in scope yet.",
    placeholder: "What the project will deliver…",
  },
  {
    field: "outOfScope",
    label: "Out of scope",
    dot: "text.disabled",
    empty: "Nothing recorded as out of scope yet.",
    placeholder: "What the project explicitly won't do…",
  },
];

// spec rows: the label in a narrow column, the text across the rest; on phones the label sits above its text
const rowSx = {
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "128px minmax(0, 1fr)" },
  columnGap: 3,
  rowGap: 0.75,
  alignItems: "start",
  px: CARD_PX,
  py: 2,
  "& + &": { borderTop: 1, borderColor: "divider" },
};

// body2 like the text beside it, so the label lines up with the text's first line
const PartLabel = ({ part, id }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: "1.6em" }}>
    <Box aria-hidden sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: part.dot, flexShrink: 0 }} />
    <Typography id={id} variant="body2" component="h3" sx={{ fontWeight: 600, color: "text.secondary" }}>
      {part.label}
    </Typography>
  </Box>
);

// In scope / Out of scope: two rich texts (TipTap, saved as JSON strings and drawn by RichText node by node,
// never as HTML, so nothing in them runs), each folded after 8 lines with "Show full text". Writing out of scope
// explicitly is what guards against scope creep.
// Both are saved together (the backend replaces both); each change lands in the charter history.
// No @mentions here: scope is a document, not a conversation, and mentions in it notify nobody.
const CharterScope = ({ project, charter, editable, onSaved, onNotice }) => {
  const [draft, setDraft] = useState(null); // { inScope, outOfScope } as JSON strings while editing
  const submit = useSubmit(CHARTER_ERROR_MESSAGES);

  const startEditing = () => {
    submit.clearError();
    setDraft({ inScope: charter.inScope ?? "", outOfScope: charter.outOfScope ?? "" });
  };

  const save = async () => {
    const { ok, result } = await submit.run(() => updateCharterScope(project.id, scopeRequest(draft)));
    if (!ok) return; // the draft stays, with the message under the editors
    setDraft(null);
    onNotice("Scope saved.");
    onSaved(result);
  };

  // INVALID_RICH_TEXT and every other refusal show their message under both editors; the draft stays
  const editing = draft !== null && editable;

  return (
    <OverviewSection
      title="Scope"
      action={
        editable &&
        !editing && (
          <CardAction startIcon={<EditOutlinedIcon />} onClick={startEditing}>
            Edit scope
          </CardAction>
        )
      }
    >
      <Box sx={{ pt: 0.5, pb: editing ? 0 : 1 }}>
        {PARTS.map((part) => {
          const titleId = `charter-${part.field}-title`;
          return (
            <Box key={part.field} component="section" aria-labelledby={titleId} sx={rowSx}>
              <PartLabel part={part} id={titleId} />
              <Box sx={{ minWidth: 0 }}>
                {editing ? (
                  <RichTextEditor
                    value={charter[part.field]}
                    onChange={(doc) => setDraft((prev) => ({ ...prev, [part.field]: richTextValue(doc) }))}
                    placeholder={part.placeholder}
                    ariaLabel={part.label}
                    disabled={submit.submitting}
                    minHeight={140}
                    error={Boolean(submit.error)}
                  />
                ) : isScopeEmpty(charter[part.field]) ? (
                  <Typography variant="body2" color="text.secondary">
                    {part.empty}
                  </Typography>
                ) : (
                  // keyed by the text, so a saved change starts folded again
                  <ClampedContent
                    key={charter[part.field]}
                    maxHeight={FOLD_HEIGHT}
                    moreLabel="Show full text"
                    lessLabel="Show less"
                  >
                    {/* no top margin on a leading list or heading, so the text starts level with its label */}
                    <RichText value={charter[part.field]} sx={{ "& > :first-child": { mt: 0 } }} />
                  </ClampedContent>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>

      {editing && (
        <Box sx={{ px: CARD_PX, pb: 3 }}>
          {submit.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {submit.error}
            </Alert>
          )}
          <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
            <Button color="inherit" onClick={() => setDraft(null)} disabled={submit.submitting}>
              Cancel
            </Button>
            <Button variant="contained" onClick={save} loading={submit.submitting}>
              Save scope
            </Button>
          </Box>
        </Box>
      )}
    </OverviewSection>
  );
};

export default CharterScope;
