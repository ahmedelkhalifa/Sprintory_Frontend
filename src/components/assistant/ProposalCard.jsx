import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Link, Paper, TextField, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ClampedContent from "../general/ClampedContent";
import ToneChip from "../general/ToneChip";
import ProposalInputs from "./ProposalInputs";
import { ChangeRow, ItemTitle, NoteLine, PlainValue, WasNow } from "./ProposalParts";
import SourceChips from "./chat/SourceChips";
import { ManagementChanges, ManagementResults } from "./ManagementChanges";
import CreateTaskDialog from "../tasks/CreateTaskDialog";
import { useLatched } from "../../hooks/useLatched";
import RichText from "../editor/RichText";
import { useProposal } from "./useProposal";
import {
  PROPOSAL_STATUS,
  PROPOSAL_STATUS_LABEL,
  applyButtonText,
  canPickItems,
  displayValue,
  fieldLabel,
  fullRichText,
  leftOutCount,
  openInFormTarget,
  proposalInputs,
  proposalItems,
  proposalKindLabel,
  proposalScope,
  showsCurrent,
  typedTextMatches,
} from "../../utils/proposal";
import { closedApplyText, destructiveWarning, isManagement } from "../../utils/managementProposal";
import { sourceLink } from "../../utils/insight";
import { isProjectReadOnly } from "../../utils/project";
import { isWorkspaceArchived } from "../../utils/workspace";
import { reveal } from "../../theme/motion";

// a final status as the header's tag: its color, and an icon for the two that say what happened to the data
const STATUS_LOOK = {
  APPLIED: { tone: "success.main", Icon: CheckRoundedIcon },
  FAILED: { tone: "error.main", Icon: ErrorOutlineRoundedIcon },
  CANCELLED: { tone: "text.secondary" },
  EXPIRED: { tone: "text.secondary" },
};

// a cancelled or expired card folds down to its title and this line, so old cards in a long chat stay short
const QUIET_TEXT = {
  CANCELLED: "You cancelled this. Nothing was changed.",
  EXPIRED: "This proposal expired. Ask Rin again.",
};

// What changes in one field: "Medium → High" for an edit, the proposed value alone for something new. A description or
// comment is the whole rich text from the parameters, because the preview cuts it at 500 characters and the user must be
// able to read everything they apply
const Change = ({ proposal, index, change }) => {
  const rich = change.proposed != null ? fullRichText(proposal, index, change.field) : undefined;
  const current = showsCurrent(proposal, change);
  return (
    <ChangeRow label={fieldLabel(change.field)}>
      {current && !rich && (
        <WasNow was={displayValue(change.field, change.current)} now={displayValue(change.field, change.proposed)} />
      )}
      {current && rich && <WasNow was={displayValue(change.field, change.current)} />}
      {rich ? (
        <ClampedContent maxHeight={180} moreLabel="Show all" lessLabel="Show less">
          <RichText value={rich} />
        </ClampedContent>
      ) : (
        !current && <PlainValue>{displayValue(change.field, change.proposed)}</PlainValue>
      )}
    </ChangeRow>
  );
};

// the pending preview: one block per item, its name over its field rows, with a checkbox each in a batch of task changes
// (on one gutter, so they line up); an unticked item fades. A management batch is applied whole, so it has none
const Preview = ({ card, template }) => {
  const { proposal, ticked, toggleItem, busy } = card;
  const items = proposalItems(proposal);
  const pickable = canPickItems(proposal);
  const management = isManagement(proposal);

  return (
    <Box component="ul" aria-label="What will change" sx={{ m: 0, p: 0 }}>
      {items.map((item, index) => {
        const isTicked = ticked.includes(index);
        return (
          <Box
            component="li"
            key={index}
            sx={{
              listStyle: "none",
              py: 1.25,
              display: "grid",
              gridTemplateColumns: pickable ? "28px minmax(0, 1fr)" : "minmax(0, 1fr)",
              ...(index < items.length - 1 && { borderBottom: 1, borderColor: "divider" }),
            }}
          >
            {pickable && (
              <Checkbox
                size="small"
                checked={isTicked}
                disabled={Boolean(busy)}
                onChange={() => toggleItem(index)}
                slotProps={{ input: { "aria-label": `Apply ${item.label}` } }}
                sx={{ p: 0.25, mt: "-2px", alignSelf: "start", justifySelf: "start", ml: -0.5 }}
              />
            )}
            <Box sx={{ minWidth: 0, ...(pickable && !isTicked && { opacity: 0.5 }) }}>
              {management ? (
                <ManagementChanges proposal={proposal} index={index} template={template} />
              ) : (
                <>
                  <ItemTitle label={item.label} />
                  <Box sx={{ mt: 0.25 }}>
                    {(item.changes ?? []).map((change, i) => (
                      <Change key={`${change.field}:${i}`} proposal={proposal} index={index} change={change} />
                    ))}
                  </Box>
                </>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

// "Applied": what was created or changed, as links, with the service's warning (a WIP limit) under each
const Results = ({ proposal, onLeave }) => {
  const left = leftOutCount(proposal);
  return (
    <Box>
      <Box component="ul" aria-label="Applied changes" sx={{ m: 0, p: 0 }}>
        {(proposal.results ?? []).map((result) => {
          const to = sourceLink(result.source);
          return (
            <Box component="li" key={result.item} sx={{ listStyle: "none", py: 0.5 }}>
              <ItemTitle label={result.source?.label}>
                {to && (
                  <Link component={RouterLink} to={to} underline="hover" onClick={onLeave}>
                    {result.source.label}
                  </Link>
                )}
              </ItemTitle>
              {result.warning && (
                <Box sx={{ mt: 0.25 }}>
                  <NoteLine small>{result.warning}</NoteLine>
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
      {left > 0 && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "text.secondary" }}>
          {left === 1 ? "1 item was left out." : `${left} items were left out.`}
        </Typography>
      )}
    </Box>
  );
};

// a destructive change's mark in the header: the red of ConfirmDialog's danger badge, small
const DangerMark = () => (
  <Box
    aria-hidden
    sx={{
      width: 22,
      height: 22,
      borderRadius: "50%",
      flexShrink: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "error.main",
      bgcolor: (theme) => alpha(theme.palette.error.main, 0.14),
    }}
  >
    <DeleteOutlineRoundedIcon sx={{ fontSize: 14 }} />
  </Box>
);

// the confirmations a change needs ticked: plain rows with the warning's icon; one a refused Apply added is ringed
const Confirmations = ({ card }) => (
  <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
    {card.confirmations.map((confirmation) => (
      <FormControlLabel
        key={confirmation.type}
        sx={{
          m: 0,
          alignItems: "flex-start",
          borderRadius: 1.5,
          ...(card.highlighted === confirmation.type && { outline: 2, outlineColor: "warning.main", outlineOffset: 2 }),
        }}
        control={
          <Checkbox
            size="small"
            checked={card.confirmed.includes(confirmation.type)}
            disabled={Boolean(card.busy)}
            onChange={() => card.toggleConfirmation(confirmation.type)}
            sx={{ p: 0.25, mr: 0.75, ml: -0.5, mt: "-1px" }}
          />
        }
        label={
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
            <WarningAmberRoundedIcon aria-hidden sx={{ fontSize: 16, color: "warning.main", mt: "2px", flexShrink: 0 }} />
            <Typography variant="body2">{confirmation.message}</Typography>
          </Box>
        }
      />
    ))}
  </Box>
);

/**
 * The proposal card (PMP-200, PMP-201, ai-docs.md §15.9 and §16.5): one component under chat answers, in the Ask Rin
 * panel and after Apply on an insight, for every action. Built like a code review's diff: a header with the kind of
 * change and its size ("Task changes · 3 tasks"), the summary, every change as "was → now" (gray and struck through,
 * then the new value), and one action bar with Apply at its right edge.
 * Pending: the preview, item checkboxes in a batch of task changes, then "Before applying" (the fields the action still
 * needs, a checkbox per confirmation, a destructive one's typed text), and Open in form / Cancel / Apply. A destructive
 * change gets the red mark and its warning as one line, and Apply named after it. In a closed project only its own
 * reopening can be applied; Cancel always works. Afterwards the header's tag says what happened and the body is what
 * the backend returned: Applied with links, Failed with its reason; Cancelled and Expired fold to one line. The card
 * changes nothing by itself: Apply is the only thing that does, and a final proposal is never applied again (the buttons
 * are gone, and the backend answers it unchanged anyway).
 * Open in form (one item) is part of the card, so every place that shows it has it: a new task opens the create window
 * filled in, anything else the page where it's done by hand. The proposal stays pending. `onLeave` runs before the card
 * navigates away (a window around it closes); `onSettled(proposal)` runs once a final status arrives.
 */
const ProposalCard = ({ proposal: initial, projectId, workspace, project, onSettled, onLeave }) => {
  const card = useProposal({ initial, projectId, onSettled });
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const shownForm = useLatched(form);
  const { proposal, status, busy, error } = card;
  const pending = status === PROPOSAL_STATUS.PENDING;
  const target = pending ? openInFormTarget(proposal, workspace, project) : null;
  const openInForm = () => {
    if (target.kind === "create-task") {
      setForm(target);
      return;
    }
    onLeave?.();
    navigate(target.to);
  };
  const typedMismatch = card.typedText.trim() !== "" && !typedTextMatches(proposal, card.typedText);
  const management = isManagement(proposal);
  const sources = proposal.sources ?? [];
  const closedText = pending
    ? closedApplyText(proposal, { readOnly: isProjectReadOnly(project), workspaceArchived: isWorkspaceArchived(workspace) })
    : "";
  const destructive = pending && proposal.destructive;
  const scope = pending ? proposalScope(proposal, card.ticked.length) : "";
  const look = STATUS_LOOK[status];
  const asks = pending && !closedText && (card.confirmations.length > 0 || proposal.destructive || proposalInputs(proposal).length > 0);

  return (
    <Paper variant="outlined" component="section" aria-label={proposal.preview?.summary} sx={{ overflow: "hidden" }}>
      {/* what kind of change, and how big; afterwards what happened to it */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 2, minHeight: 40, borderBottom: 1, borderColor: "divider" }}>
        {destructive && <DangerMark />}
        <Typography variant="caption" sx={{ fontWeight: 600, color: destructive ? "error.main" : "text.secondary", minWidth: 0 }} noWrap>
          {proposalKindLabel(proposal)}
        </Typography>
        <Box sx={{ flex: 1 }} />
        {scope && (
          <Typography variant="caption" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
            {scope}
          </Typography>
        )}
        {!pending && look && (
          <Box key={status} sx={{ flexShrink: 0, ...reveal(0) }}>
            <ToneChip tag label={PROPOSAL_STATUS_LABEL[status]} tone={look.tone} icon={look.Icon && <look.Icon />} />
          </Box>
        )}
      </Box>

      <Box sx={{ px: 2, pt: 1.5, pb: pending ? 1.5 : 2 }}>
        <Typography variant="subtitle1" component="h3" sx={{ overflowWrap: "anywhere" }}>
          {proposal.preview?.summary}
        </Typography>

        {destructive && (
          <Box sx={{ mt: 0.75 }}>
            <NoteLine tone="error">{destructiveWarning(proposal)}</NoteLine>
          </Box>
        )}

        {pending && (
          <Box sx={{ mt: 0.5 }}>
            <Preview card={card} template={project?.template} />
          </Box>
        )}

        {/* the outcome arrives in place of the preview, where Apply was pressed */}
        {!pending && (
          <Box key={status} sx={{ mt: 0.75, ...reveal(0) }}>
            {status === PROPOSAL_STATUS.APPLIED &&
              (management ? (
                <ManagementResults proposal={proposal} template={project?.template} onLeave={onLeave} />
              ) : (
                <Results proposal={proposal} onLeave={onLeave} />
              ))}
            {status === PROPOSAL_STATUS.FAILED && (
              <NoteLine tone="error">
                {proposal.failureReason || "The proposal could not be applied."} Nothing was changed.
              </NoteLine>
            )}
            {QUIET_TEXT[status] && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {QUIET_TEXT[status]}
              </Typography>
            )}
          </Box>
        )}

        {pending && management && sources.length > 0 && (
          <Box sx={{ mt: 1 }}>
            <SourceChips sources={sources} onOpen={onLeave} />
          </Box>
        )}

        {/* what Apply still needs from the person, in one quiet group */}
        {asks && (
          <Box component="section" aria-label="Before applying" sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: "divider" }}>
            <Typography variant="caption" component="h4" sx={{ display: "block", fontWeight: 600, color: "text.secondary", mb: 1 }}>
              Before applying
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <ProposalInputs card={card} />
              {card.confirmations.length > 0 && <Confirmations card={card} />}
              {proposal.destructive && (
                <TextField
                  fullWidth
                  size="small"
                  label={`Type "${proposal.confirmationText}" to confirm`}
                  value={card.typedText}
                  disabled={Boolean(busy)}
                  onChange={(e) => card.setTypedText(e.target.value)}
                  error={typedMismatch}
                  helperText={typedMismatch ? "This doesn't match yet." : undefined}
                  autoComplete="off"
                />
              )}
            </Box>
          </Box>
        )}

        {error && (
          <Alert
            severity="error"
            sx={{ mt: 1.5 }}
            action={
              card.uncertain && (
                <Button color="inherit" size="small" loading={busy === "reload"} onClick={card.reload}>
                  Check again
                </Button>
              )
            }
          >
            {error}
          </Alert>
        )}

        {closedText && (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            {closedText}
          </Alert>
        )}
      </Box>

      {/* one action bar: the way to do it by hand on the left, the decision on the right */}
      {pending && (
        <Box sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: "divider" }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            {target && (
              <Button variant="outlined" size="small" disabled={Boolean(busy)} onClick={openInForm}>
                {target.label}
              </Button>
            )}
            <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>
              <Button size="small" color="inherit" disabled={Boolean(busy)} loading={busy === "cancel"} onClick={card.cancel}>
                Cancel
              </Button>
              <Button
                size="small"
                variant="contained"
                color={proposal.destructive ? "error" : "primary"}
                disabled={!card.canApply || Boolean(closedText)}
                loading={busy === "apply"}
                onClick={card.apply}
              >
                {applyButtonText(proposal, card.ticked.length)}
              </Button>
            </Box>
          </Box>
          {target?.note && (
            <Typography variant="caption" component="p" sx={{ mt: 0.75, color: "text.secondary" }}>
              {target.note}
            </Typography>
          )}
        </Box>
      )}

      {shownForm && (
        <CreateTaskDialog
          open={Boolean(form)}
          project={project}
          initialValues={shownForm.values}
          onClose={() => setForm(null)}
          onCreated={() => setForm(null)}
        />
      )}
    </Paper>
  );
};

export default ProposalCard;
