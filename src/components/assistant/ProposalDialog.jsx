import { useId } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import ProposalCard from "./ProposalCard";
import { useLatched } from "../../hooks/useLatched";

// The proposal card in a window, for Apply on an insight's suggested action (PMP-200). `proposal` null closes it. Closing
// a pending card leaves the proposal unused (it expires after 7 days); Cancel on the card is the explicit way.
// "Open in form" is the card's own (a page it navigates to closes this window first).
// `onSettled(proposal)` runs when the card reaches a final status, so the page can load what the change touched.
const ProposalDialog = ({ proposal, workspace, project, onClose, onSettled }) => {
  const titleId = useId();
  const shown = useLatched(proposal);

  if (!shown) return null;

  return (
    <Dialog open={Boolean(proposal)} onClose={onClose} maxWidth="sm" fullWidth aria-labelledby={titleId}>
      <DialogTitle id={titleId} sx={{ pb: 1 }}>
        Review the change
      </DialogTitle>
      <DialogContent>
        {/* a new card for every proposal, so nothing ticked or typed carries over */}
        <ProposalCard
          key={shown.id}
          proposal={shown}
          projectId={project.id}
          workspace={workspace}
          project={project}
          onSettled={onSettled}
          onLeave={onClose}
        />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ProposalDialog;
