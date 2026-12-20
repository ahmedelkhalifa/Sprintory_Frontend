import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import SummaryPanel from "./SummaryPanel";
import { useSummary } from "./useSummary";
import { canSeeAssistant } from "../../../utils/insight";
import { canSummarizeSprint } from "../../../utils/summary";

const SprintSummaryDialog = ({ open, project, sprint, onClose }) => {
  // always this exact sprint's id, never "the active one", so an ended sprint's page summarizes that sprint
  const state = useSummary({ projectId: project.id, kind: "SPRINT", sprintId: sprint.id });
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ overflowWrap: "anywhere" }}>Summary of {sprint.name}</DialogTitle>
      <DialogContent sx={{ px: 0 }}>
        <SummaryPanel state={state} kind="SPRINT" projectName={project.name} px={3} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// "Summarize this sprint" (PMP-199 §14.10) on the Sprints tab's running sprint and an ended sprint's page: opens the
// sprint's latest summary, with Generate there. Only for a started Scrum sprint and members who see the work
const SummarizeSprintButton = ({ project, sprint, size = "small" }) => {
  const [open, setOpen] = useState(false);
  // the dialog loads only once it's been opened, then stays mounted so its close can play
  const [mounted, setMounted] = useState(false);
  if (project.template !== "SCRUM" || !canSummarizeSprint(sprint) || !canSeeAssistant(project)) return null;
  return (
    <>
      <Button
        variant="outlined"
        size={size}
        startIcon={<AutoAwesomeOutlinedIcon />}
        onClick={() => {
          setMounted(true);
          setOpen(true);
        }}
        sx={{ flexShrink: 0 }}
      >
        Summarize this sprint
      </Button>
      {mounted && <SprintSummaryDialog open={open} project={project} sprint={sprint} onClose={() => setOpen(false)} />}
    </>
  );
};

export default SummarizeSprintButton;
