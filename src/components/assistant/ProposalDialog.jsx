import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import CreateTaskDialog from "../tasks/CreateTaskDialog";
import ProposalCard from "./ProposalCard";
import { useLatched } from "../../hooks/useLatched";

// The proposal card in a window, for Apply on an insight's suggested action (PMP-200). `proposal` null closes it. Closing
// a pending card leaves the proposal unused (it expires after 7 days); Cancel on the card is the explicit way.
// "Open in form": a new task opens the create window filled in, anything else goes to the task's own page; the
// proposal stays pending either way, and saving the form is a normal change, not an apply.
// `onSettled(proposal)` runs when the card reaches a final status, so the page can load what the change touched.
const ProposalDialog = ({ proposal, workspace, project, onClose, onSettled }) => {
  const titleId = useId();
  const navigate = useNavigate();
  const shown = useLatched(proposal);
  const [form, setForm] = useState(null);
  const shownForm = useLatched(form);

  if (!shown) return null;

  const openInForm = (target) => {
    if (target.kind === "create-task") {
      setForm(target.values);
      return;
    }
    onClose();
    navigate(target.to);
  };

  return (
    <>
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
            onOpenInForm={openInForm}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} color="inherit">
            Close
          </Button>
        </DialogActions>
      </Dialog>
      {shownForm && (
        <CreateTaskDialog
          open={Boolean(form)}
          project={project}
          initialValues={shownForm}
          onClose={() => setForm(null)}
          onCreated={() => setForm(null)}
        />
      )}
    </>
  );
};

export default ProposalDialog;
