import { useRef, useState } from "react";
import { Alert, Box, Button, FormControlLabel, Snackbar, Stack, Switch, Tab, Tabs } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageHeader from "../general/PageHeader";
import SectionCard from "../general/SectionCard";
import LoadState from "../general/LoadState";
import NoWorkAccess from "../tasks/NoWorkAccess";
import InsightRow from "./InsightRow";
import PrioritySection from "./PrioritySection";
import ProposalDialog from "./ProposalDialog";
import WhyPanel from "./WhyPanel";
import { useInsightProposal } from "./useInsightProposal";
import ChatSection from "./chat/ChatSection";
import SummariesSection from "./summary/SummariesSection";
import { useInsightLists } from "./useInsightLists";
import { usePriorities } from "./usePriorities";
import { useLatched } from "../../hooks/useLatched";
import {
  ASSISTANT_SECTIONS,
  canSeeAssistant,
  closedProjectText,
  insightSpokenName,
  rowActionLinks,
  rowApplyActions,
  sectionInsights,
} from "../../utils/insight";
import { changesProject, changesSprints } from "../../utils/managementProposal";
import { PROPOSAL_STATUS } from "../../utils/proposal";
import { priorityInsight } from "../../utils/priority";

const ROW_PX = { xs: 2, sm: 2.5 };

// the rows of one list, with their own loading, error and empty state
const InsightList = ({ label, state, insights, empty, onWhy, renderAction, renderLinks, renderApplies }) => (
  <LoadState
    loading={!state.data && !state.error}
    error={state.error}
    onRetry={state.reload}
    isEmpty={insights.length === 0}
    emptyMessage={empty}
    rows={2}
    avatar={false}
  >
    <Box component="ul" aria-label={label} sx={{ m: 0, p: 0 }}>
      {insights.map((insight, index) => (
        <InsightRow
          key={insight.key}
          insight={insight}
          px={ROW_PX}
          divider={index < insights.length - 1}
          onWhy={onWhy}
          links={renderLinks(insight)}
          applies={renderApplies(insight)}
          action={renderAction(insight)}
        />
      ))}
    </Box>
  </LoadState>
);

// one list of insights under its title
const InsightSection = ({ title, state, insights, ...list }) => (
  <SectionCard title={title} count={state.data ? insights.length : undefined}>
    <InsightList label={title} state={state} insights={insights} {...list} />
  </SectionCard>
);

// Risks (PMP-198): one section, two tabs (Delays, Bottlenecks), each in the server's order. The backend sends both types
// in the one list, so switching tabs asks for nothing. A tab's count only appears once the list has loaded.
const TabbedSection = ({ title, tabs, state, ...list }) => {
  const [tabId, setTabId] = useState(tabs[0].id);
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const tabInsights = (t) => sectionInsights(state.data, t);
  const panelId = `${title}-panel`;

  return (
    <SectionCard
      title={title}
      toolbar={
        <Tabs
          value={tab.id}
          onChange={(_, value) => setTabId(value)}
          aria-label={title}
          variant="scrollable"
          scrollButtons={false}
          sx={{ minHeight: 36, "& .MuiTab-root": { minHeight: 36, py: 0 } }}
        >
          {tabs.map((t) => (
            <Tab
              key={t.id}
              value={t.id}
              id={`${title}-tab-${t.id}`}
              aria-controls={panelId}
              label={state.data ? `${t.title} ${tabInsights(t).length}` : t.title}
            />
          ))}
        </Tabs>
      }
    >
      <Box role="tabpanel" id={panelId} aria-labelledby={`${title}-tab-${tab.id}`}>
        <InsightList
          label={`${title}: ${tab.title}`}
          state={state}
          insights={tabInsights(tab)}
          empty={tab.empty}
          {...list}
        />
      </Box>
    </SectionCard>
  );
};

// .../assistant (PMP-194): what the backend's rules found in this project, in two lists (Priorities, Risks) in the
// server's order, and the chat (PMP-199). Every row explains itself ("Why?") and can be dismissed, for the caller
// only, by everyone who sees the work, Viewers too; "Show dismissed" lists those with Undo. Read-only projects can't
// change that. Not a tab: the Overview stays selected (ProjectPage's OVERVIEW_PAGES) and its card is the way in.
// Priorities (PMP-197) has its own endpoint, which also knows the suggested order and the tasks that need no change.
const AssistantPage = ({ workspace, project, writable, onBack, onProjectChanged }) => {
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

  // Apply (PMP-200): a suggested action becomes a proposal and its card opens; the lists reload once it is applied,
  // because the facts they were worked out from have changed. A management action (PMP-201) can also change what stays on
  // screen around the card: the project itself (its state, the caller's permissions, the members in the header) and the
  // sprints a summary can be about. Every other page loads again when it is opened
  const proposals = useInsightProposal(project.id);
  const reloadAll = () => {
    active.reload();
    dismissed.reload();
    priorities.reload();
  };
  const [sprintVersion, setSprintVersion] = useState(0);
  const onSettled = (proposal) => {
    reloadAll();
    if (proposal.status !== PROPOSAL_STATUS.APPLIED) return;
    if (changesProject(proposal)) onProjectChanged();
    if (changesSprints(proposal)) setSprintVersion((version) => version + 1);
  };
  // a refusal to prepare the change shows in the same snackbar as a dismissal's result
  const toast = notice ?? (proposals.error ? { severity: "error", text: proposals.error } : null);
  const shownToast = useLatched(toast);
  const clearToast = () => {
    clearNotice();
    proposals.clearError();
  };

  if (!canView) return <NoWorkAccess />;

  // the actions the backend allowed for this caller that have a page: the change can be made by hand there
  const renderLinks = (insight) => rowActionLinks(insight, workspace, project);
  // in a writable project the ones that can be applied also get an Apply button, which only opens the proposal card
  const renderApplies = (insight) =>
    writable
      ? rowApplyActions(insight).map(({ action, text }) => ({
          label: text,
          loading: proposals.isStarting(action),
          disabled: Boolean(proposals.proposal),
          onClick: () => proposals.start(action),
        }))
      : [];

  const moveButton = (spoken, label, run) => (insight) => (
    <Button
      size="small"
      color="inherit"
      loading={isSaving(insight.key)}
      disabled={!writable}
      aria-label={`${spoken} ${insightSpokenName(insight)}`}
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
            {ASSISTANT_SECTIONS.map((section) => {
              if (section.id === "priorities") {
                return (
                  <PrioritySection
                    key={section.id}
                    title={section.title}
                    empty={section.empty}
                    priorities={priorities}
                    workspace={workspace}
                    project={project}
                    px={ROW_PX}
                    onWhy={(row) => setWhy(priorityInsight(row))}
                    renderApplies={(row) => renderApplies(priorityInsight(row))}
                    renderAction={(row) => (row.dismissed ? undoButton : dismissButton)(priorityInsight(row))}
                  />
                );
              }
              // Risks: Delays and Bottlenecks tabs (PMP-198)
              if (section.tabs) {
                return (
                  <TabbedSection
                    key={section.id}
                    title={section.title}
                    tabs={section.tabs}
                    state={active}
                    onWhy={setWhy}
                    renderLinks={renderLinks}
                    renderApplies={renderApplies}
                    renderAction={dismissButton}
                  />
                );
              }
              return (
                <InsightSection
                  key={section.id}
                  title={section.title}
                  state={active}
                  insights={sectionInsights(active.data, section)}
                  empty={section.empty}
                  onWhy={setWhy}
                  renderLinks={renderLinks}
                    renderApplies={renderApplies}
                  renderAction={dismissButton}
                />
              );
            })}
            {showDismissed && (
              <InsightSection
                title="Dismissed by you"
                state={dismissed}
                insights={dismissed.data?.insights ?? []}
                empty="You haven't dismissed anything that still applies."
                onWhy={setWhy}
                renderLinks={renderLinks}
                    renderApplies={renderApplies}
                renderAction={undoButton}
              />
            )}
          </Stack>
        )}
        {/* closed projects keep their summaries and chat, read-only (PMP-199) */}
        <SummariesSection project={project} version={sprintVersion} />
        <ChatSection project={project} workspace={workspace} readOnly={Boolean(closed) || !writable} onApplied={onSettled} />
      </Stack>

      <WhyPanel
        insight={why}
        onClose={() => setWhy(null)}
        workspace={workspace}
        project={project}
        onApply={writable ? proposals.start : undefined}
      />
      <ProposalDialog
        proposal={proposals.proposal}
        workspace={workspace}
        project={project}
        onClose={proposals.close}
        onSettled={onSettled}
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={5000}
        onClose={clearToast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={shownToast?.severity ?? "success"} variant="filled" onClose={clearToast} sx={{ width: "100%" }}>
          {shownToast?.text}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AssistantPage;
