import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Link, Paper, TextField, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import ClampedContent from "../general/ClampedContent";
import ToneChip from "../general/ToneChip";
import ProposalInputs from "./ProposalInputs";
import SourceList from "./SourceList";
import { ManagementChanges, ManagementResults } from "./ManagementChanges";
import CreateTaskDialog from "../tasks/CreateTaskDialog";
import { useLatched } from "../../hooks/useLatched";
import RichText from "../editor/RichText";
import { useProposal } from "./useProposal";
import {
  PROPOSAL_STATUS,
  PROPOSAL_STATUS_LABEL,
  canPickItems,
  displayValue,
  fieldLabel,
  fullRichText,
  leftOutCount,
  openInFormTarget,
  proposalItems,
  showsCurrent,
  typedTextMatches,
} from "../../utils/proposal";
import { closedApplyText, destructiveWarning, isManagement } from "../../utils/managementProposal";
import { sourceLink } from "../../utils/insight";
import { isProjectReadOnly } from "../../utils/project";
import { isWorkspaceArchived } from "../../utils/workspace";

const STATUS_TONE = {
  PENDING: "text.secondary",
  APPLIED: "success.main",
  CANCELLED: "text.secondary",
  FAILED: "error.main",
  EXPIRED: "text.secondary",
};

const NONE = (
  <Typography component="span" variant="body2" sx={{ color: "text.secondary", fontStyle: "italic" }}>
    None
  </Typography>
);

// one value as text; an empty one is "None"
const Value = ({ field, value, muted = false }) => {
  const text = displayValue(field, value);
  if (text == null) return NONE;
  return (
    <Typography
      component="span"
      variant="body2"
      sx={{ overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...(muted && { color: "text.secondary" }) }}
    >
      {text}
    </Typography>
  );
};

// What changes in one field: "Medium → High" for an edit, the proposed value alone for something new. A description or
// comment is the whole rich text from the parameters, because the preview cuts it at 500 characters and the user must be
// able to read everything they apply
const Change = ({ proposal, index, change }) => {
  const rich = change.proposed != null ? fullRichText(proposal, index, change.field) : undefined;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "112px minmax(0, 1fr)" },
        columnGap: 1.5,
        rowGap: 0.25,
        py: 0.5,
      }}
    >
      <Typography variant="caption" sx={{ color: "text.secondary", pt: { sm: 0.25 } }}>
        {fieldLabel(change.field)}
      </Typography>
      <Box sx={{ minWidth: 0 }}>
        {showsCurrent(proposal, change) && (
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 0.75 }}>
            <Value field={change.field} value={change.current} muted />
            <ArrowForwardRoundedIcon aria-label="changes to" sx={{ fontSize: 14, color: "text.secondary", alignSelf: "center" }} />
            {!rich && <Value field={change.field} value={change.proposed} />}
          </Box>
        )}
        {rich ? (
          <ClampedContent maxHeight={180} moreLabel="Show all" lessLabel="Show less">
            <RichText value={rich} />
          </ClampedContent>
        ) : (
          !showsCurrent(proposal, change) && <Value field={change.field} value={change.proposed} />
        )}
      </Box>
    </Box>
  );
};

const ItemChanges = ({ proposal, item, index }) => (
  <Box>
    {(item.changes ?? []).map((change, i) => (
      <Change key={`${change.field}:${i}`} proposal={proposal} index={index} change={change} />
    ))}
  </Box>
);

// the pending preview: one block per item, with a checkbox each in a batch of task changes. A management batch is
// applied whole, so it has none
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
              py: 1,
              display: "flex",
              alignItems: "flex-start",
              gap: 0.5,
              ...(index < items.length - 1 && { borderBottom: 1, borderColor: "divider" }),
              ...(pickable && !isTicked && { opacity: 0.55 }),
            }}
          >
            {pickable && (
              <Checkbox
                size="small"
                checked={isTicked}
                disabled={Boolean(busy)}
                onChange={() => toggleItem(index)}
                slotProps={{ input: { "aria-label": `Apply ${item.label}` } }}
                sx={{ mt: -0.25, ml: -1 }}
              />
            )}
            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
              {management ? (
                <ManagementChanges proposal={proposal} index={index} template={template} />
              ) : (
                <>
                  <Typography variant="body2" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
                    {item.label}
                  </Typography>
                  <ItemChanges proposal={proposal} item={item} index={index} />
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
const Results = ({ proposal }) => {
  const left = leftOutCount(proposal);
  return (
    <Box>
      <Box component="ul" aria-label="Applied changes" sx={{ m: 0, p: 0 }}>
        {(proposal.results ?? []).map((result) => {
          const to = sourceLink(result.source);
          return (
            <Box component="li" key={result.item} sx={{ listStyle: "none", py: 0.5 }}>
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {to ? (
                  <Link component={RouterLink} to={to} underline="hover">
                    {result.source.label}
                  </Link>
                ) : (
                  result.source?.label
                )}
              </Typography>
              {result.warning && (
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5, mt: 0.25 }}>
                  <WarningAmberRoundedIcon sx={{ fontSize: 16, color: "warning.main", mt: "2px" }} />
                  <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    {result.warning}
                  </Typography>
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

const FINAL_TEXT = {
  CANCELLED: "You cancelled this proposal. Nothing was changed.",
  EXPIRED: "This proposal expired. Ask the assistant again.",
};

/**
 * The proposal card (PMP-200, PMP-201, ai-docs.md §15.9 and §16.5): one component under chat answers and after Apply on
 * an insight, for every action.
 * Pending: the preview (every change as "current → new"), item checkboxes in a batch of task changes, the fields the
 * action still needs, a checkbox per confirmation, the warning and typed text of a destructive one, and Apply / Cancel /
 * Open in form. In a closed project only its own reopening can be applied; Cancel always works. Afterwards: the proposal the backend returned,
 * Applied with links, Failed with its reason, Cancelled or Expired, and no buttons. The card changes nothing by itself:
 * Apply is the only thing that does, and a final proposal is never applied again (the buttons are gone, and the backend
 * answers it unchanged anyway).
 * Open in form (one item) is part of the card, so every place that shows it has it: a new task opens the create window
 * filled in, anything else the page where it's done by hand. The proposal stays pending. `onLeave` runs before the card navigates away
 * (a window around it closes); `onSettled(proposal)` runs once a final status arrives.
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

  return (
    <Paper variant="outlined" component="section" aria-label={proposal.preview?.summary} sx={{ p: 2 }}>
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1.5 }}>
        <Typography variant="subtitle2" component="h3" sx={{ overflowWrap: "anywhere" }}>
          {proposal.preview?.summary}
        </Typography>
        {/* a pending card is the open question; the chip is for what happened */}
        {!pending && <ToneChip tag label={PROPOSAL_STATUS_LABEL[status]} tone={STATUS_TONE[status]} />}
      </Box>

      {proposal.destructive && pending && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {destructiveWarning(proposal)}
        </Alert>
      )}

      <Box sx={{ mt: 1 }}>
        {pending && <Preview card={card} template={project?.template} />}
        {status === PROPOSAL_STATUS.APPLIED &&
          (management ? (
            <ManagementResults proposal={proposal} template={project?.template} onLeave={onLeave} />
          ) : (
            <Results proposal={proposal} />
          ))}
        {status === PROPOSAL_STATUS.FAILED && (
          <Alert severity="error" sx={{ mt: 0.5 }}>
            {proposal.failureReason || "The proposal could not be applied."} Nothing was changed.
          </Alert>
        )}
        {FINAL_TEXT[status] && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
            {FINAL_TEXT[status]}
          </Typography>
        )}
      </Box>

      {pending && management && sources.length > 0 && (
        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" component="h4" sx={{ fontWeight: 600, color: "text.secondary" }}>
            Sources
          </Typography>
          <SourceList sources={sources} onOpen={onLeave} />
        </Box>
      )}

      {pending && !closedText && <ProposalInputs card={card} />}

      {pending && !closedText && card.confirmations.length > 0 && (
        <Box sx={{ mt: 1.5, display: "flex", flexDirection: "column", gap: 0.5 }}>
          {card.confirmations.map((confirmation) => (
            <Alert
              key={confirmation.type}
              severity="warning"
              icon={false}
              sx={{ py: 0, ...(card.highlighted === confirmation.type && { outline: 2, outlineColor: "warning.main" }) }}
            >
              <FormControlLabel
                sx={{ m: 0, alignItems: "center" }}
                control={
                  <Checkbox
                    size="small"
                    checked={card.confirmed.includes(confirmation.type)}
                    disabled={Boolean(busy)}
                    onChange={() => card.toggleConfirmation(confirmation.type)}
                    sx={{ ml: -1 }}
                  />
                }
                label={<Typography variant="body2">{confirmation.message}</Typography>}
              />
            </Alert>
          ))}
        </Box>
      )}

      {pending && !closedText && proposal.destructive && (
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
          sx={{ mt: 1.5 }}
        />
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

      {pending && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 2 }}>
          <Button
            variant="contained"
            color={proposal.destructive ? "error" : "primary"}
            disabled={!card.canApply || Boolean(closedText)}
            loading={busy === "apply"}
            onClick={card.apply}
          >
            Apply
          </Button>
          <Button color="inherit" disabled={Boolean(busy)} loading={busy === "cancel"} onClick={card.cancel}>
            Cancel
          </Button>
          {target && (
            <Button disabled={Boolean(busy)} onClick={openInForm} sx={{ ml: { sm: "auto" } }}>
              {target.label}
            </Button>
          )}
        </Box>
      )}
      {target?.note && (
        <Typography variant="caption" component="p" sx={{ mt: 0.75, color: "text.secondary" }}>
          {target.note}
        </Typography>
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
