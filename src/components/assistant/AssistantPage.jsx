import { useRef, useState } from "react";
import { Alert, Box, Button, FormControlLabel, Snackbar, Stack, Switch, TextField, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageHeader from "../general/PageHeader";
import SectionCard from "../general/SectionCard";
import LoadState from "../general/LoadState";
import ToneChip from "../general/ToneChip";
import NoWorkAccess from "../tasks/NoWorkAccess";
import InsightRow from "./InsightRow";
import PrioritySection from "./PrioritySection";
import WhyPanel from "./WhyPanel";
import { useInsightLists } from "./useInsightLists";
import { usePriorities } from "./usePriorities";
import { useLatched } from "../../hooks/useLatched";
import { ASSISTANT_SECTIONS, canSeeAssistant, closedProjectText, sectionInsights } from "../../utils/insight";
import { priorityInsight } from "../../utils/priority";

const ROW_PX = { xs: 2, sm: 2.5 };

// one list of insights under its title, with its own loading, error and empty state
const InsightSection = ({ title, state, insights, empty, onWhy, renderAction }) => (
  <SectionCard title={title} count={state.data ? insights.length : undefined}>
    <LoadState
      loading={!state.data && !state.error}
      error={state.error}
      onRetry={state.reload}
      isEmpty={insights.length === 0}
      emptyMessage={empty}
      rows={2}
      avatar={false}
    >
      <Box component="ul" aria-label={title} sx={{ m: 0, p: 0 }}>
        {insights.map((insight, index) => (
          <InsightRow
            key={insight.key}
            insight={insight}
            px={ROW_PX}
            divider={index < insights.length - 1}
            onWhy={onWhy}
            action={renderAction(insight)}
          />
        ))}
      </Box>
    </LoadState>
  </SectionCard>
);

// the chat comes with its own story: until then it only says so, and answers nothing
const ChatPlaceholder = () => (
  <SectionCard
    title="Chat"
    toolbar={
      // a box of its own, so the chip keeps its width on phones
      <Box>
        <ToneChip tag label="Coming soon" />
      </Box>
    }
  >
    <Box sx={{ px: ROW_PX, py: 2 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        You will be able to ask questions about this project here.
      </Typography>
      <TextField disabled fullWidth size="small" label="Ask about this project" />
    </Box>
  </SectionCard>
);

// .../assistant (PMP-194): what the backend's rules found in this project, in two lists (Priorities, Risks) in the
// server's order, and the place of the later chat. Every row explains itself ("Why?") and can be dismissed, for the caller
// only, by everyone who sees the work, Viewers too; "Show dismissed" lists those with Undo. Read-only projects can't
// change that. Not a tab: the Overview stays selected (ProjectPage's OVERVIEW_PAGES) and its card is the way in.
// Priorities (PMP-197) has its own endpoint, which also knows the suggested order and the tasks that need no change.
const AssistantPage = ({ workspace, project, writable, onBack }) => {
  const canView = canSeeAssistant(project);
  const closed = closedProjectText(project);
  const [showDismissed, setShowDismissed] = useState(false);
  const [why, setWhy] = useState(null);
  // the row (and its focused button) goes away after a change, so the focus goes to the lists instead of nowhere
  const lists = useRef(null);
  const priorities = usePriorities({ projectId: project.id, enabled: canView && !closed });
  const { active, dismissed, isSaving, dismiss, restore, notice, clearNotice } = useInsightLists({
    projectId: project.id,
    enabled: canView && !closed,
    showDismissed,
    onMoved: (key, isDismissed) => {
      lists.current?.focus({ preventScroll: true });
      priorities.moved(key, isDismissed);
    },
    onStale: priorities.reload,
  });
  // the text stays while the snackbar leaves
  const shownNotice = useLatched(notice);

  if (!canView) return <NoWorkAccess />;

  const moveButton = (spoken, label, run) => (insight) => (
    <Button
      size="small"
      color="inherit"
      loading={isSaving(insight.key)}
      disabled={!writable}
      aria-label={`${spoken} ${insight.title}`}
      onClick={() => run(insight)}
      sx={{ color: "text.secondary" }}
    >
      {label}
    </Button>
  );
  const dismissButton = moveButton("Dismiss", "Dismiss", dismiss);
  const undoButton = moveButton("Undo dismissing", "Undo", restore);

  return (
    <Box>
      <PageHeader
        breadcrumb={
          <Button color="inherit" startIcon={<ArrowBackIcon />} onClick={onBack}>
            Back to overview
          </Button>
        }
        title="Assistant"
        subtitle={`What needs attention in ${project.name}, and why.`}
        actions={
          !closed && (
            <FormControlLabel
              control={<Switch checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} />}
              label="Show dismissed"
              sx={{ mr: 0 }}
            />
          )
        }
      />

      <Stack spacing={3}>
        {closed ? (
          <Alert severity="info">{closed}</Alert>
        ) : (
          <Stack ref={lists} tabIndex={-1} spacing={3} role="group" aria-label="Insights" sx={{ outline: "none" }}>
            {ASSISTANT_SECTIONS.map((section) =>
              section.id === "priorities" ? (
                <PrioritySection
                  key={section.id}
                  title={section.title}
                  empty={section.empty}
                  priorities={priorities}
                  workspace={workspace}
                  project={project}
                  px={ROW_PX}
                  onWhy={(row) => setWhy(priorityInsight(row))}
                  renderAction={(row) => (row.dismissed ? undoButton : dismissButton)(priorityInsight(row))}
                />
              ) : (
                <InsightSection
                  key={section.id}
                  title={section.title}
                  state={active}
                  insights={sectionInsights(active.data, section)}
                  empty={section.empty}
                  onWhy={setWhy}
                  renderAction={dismissButton}
                />
              ),
            )}
            {showDismissed && (
              <InsightSection
                title="Dismissed by you"
                state={dismissed}
                insights={dismissed.data?.insights ?? []}
                empty="You haven't dismissed anything that still applies."
                onWhy={setWhy}
                renderAction={undoButton}
              />
            )}
          </Stack>
        )}
        <ChatPlaceholder />
      </Stack>

      <WhyPanel insight={why} onClose={() => setWhy(null)} />

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={clearNotice}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={shownNotice?.severity ?? "success"} variant="filled" onClose={clearNotice} sx={{ width: "100%" }}>
          {shownNotice?.text}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AssistantPage;
