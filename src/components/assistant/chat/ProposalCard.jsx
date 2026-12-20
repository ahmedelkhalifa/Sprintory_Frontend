import { Box, Button, Tooltip, Typography } from "@mui/material";
import ToneChip from "../../general/ToneChip";
import { formatDate } from "../../../utils/format";
import {
  PROPOSAL_APPLY_NOTE,
  proposalActionLabel,
  proposalItems,
  proposalStatus,
  proposalSummary,
} from "../../../utils/assistantChat";

// a change the assistant suggested (ai-docs.md §7): its type, the preview the backend built, status and expiry.
// Apply and Cancel stay disabled until the proposals story; showing a card never changes anything
const ProposalCard = ({ proposal }) => {
  const status = proposalStatus(proposal.status);
  const items = proposalItems(proposal);
  const summary = proposalSummary(proposal);
  return (
    <Box
      component="article"
      aria-label={`Proposal: ${summary}`}
      sx={{ mt: 1.5, p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}
    >
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600 }}>
          {proposalActionLabel(proposal.actionType)}
        </Typography>
        <ToneChip tag label={status.text} tone={status.tone} />
        {proposal.destructive && <ToneChip tag label="Deletes data" tone="error.main" />}
        {proposal.expiresAt && (
          <Typography variant="caption" sx={{ color: "text.secondary", ml: "auto" }}>
            Expires {formatDate(proposal.expiresAt)}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 600, overflowWrap: "anywhere" }}>
        {summary}
      </Typography>
      {items.length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
          {items.map((item, index) => (
            <Typography key={index} component="li" variant="body2" sx={{ overflowWrap: "anywhere" }}>
              {item.label}
              {item.changes.length > 0 && (
                <Box component="span" sx={{ display: "block", color: "text.secondary" }}>
                  {item.changes
                    .map((c) => (c.current === null ? `${c.field}: ${c.proposed}` : `${c.field}: ${c.current} → ${c.proposed}`))
                    .join(" · ")}
                </Box>
              )}
            </Typography>
          ))}
        </Box>
      )}
      {proposal.failureReason && (
        <Typography variant="body2" sx={{ mt: 0.5, color: "error.main" }}>
          {proposal.failureReason}
        </Typography>
      )}
      {proposal.status === "PENDING" && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1.25 }}>
          {/* a disabled button fires no events, so the tooltip sits on its wrapper */}
          <Tooltip title={PROPOSAL_APPLY_NOTE}>
            <span>
              <Button size="small" variant="contained" disabled>
                Apply
              </Button>
            </span>
          </Tooltip>
          <Tooltip title={PROPOSAL_APPLY_NOTE}>
            <span>
              <Button size="small" disabled>
                Cancel
              </Button>
            </span>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
};

export default ProposalCard;
