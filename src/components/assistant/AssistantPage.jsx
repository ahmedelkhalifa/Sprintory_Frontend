import { useRef, useState } from "react";
import { Alert, Box, Button, Drawer, IconButton, Snackbar, Tooltip, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ViewSidebarOutlinedIcon from "@mui/icons-material/ViewSidebarOutlined";
import NoWorkAccess from "../tasks/NoWorkAccess";
import CountLabel from "./CountLabel";
import NeedsAttention from "./NeedsAttention";
import ProposalDialog from "./ProposalDialog";
import RinAside from "./RinAside";
import WhyPanel from "./WhyPanel";
import RinMark from "./rin/RinMark";
import { useInsightProposal } from "./useInsightProposal";
import ChatSection from "./chat/ChatSection";
import SummariesSection from "./summary/SummariesSection";
import { useInsightLists } from "./useInsightLists";
import { usePriorities } from "./usePriorities";
import { useElementWidth } from "../../hooks/useElementWidth";
import { useLatched } from "../../hooks/useLatched";
import { reveal } from "../../theme/motion";
import { ASSISTANT_SECTIONS, canSeeAssistant, closedProjectText, insightSpokenName, rowActionLinks, rowApplyActions } from "../../utils/insight";
import { RIN_NAME } from "../../utils/assistantChat";
import { changesProject, changesSprints } from "../../utils/managementProposal";
import { PROPOSAL_STATUS } from "../../utils/proposal";
import { needsAttentionCount, RIN_ASIDE_KEY } from "../../utils/rin";

// the chat surface's width from which the side panel sits beside the chat (rail 232 + thread + panel 360); narrower,
// the panel opens as a drawer over the page
const ASIDE_MIN_WIDTH = 1000;
const ASIDE_ID = "rin-aside";

const readAsideShown = () => {
  try {
    return localStorage.getItem(RIN_ASIDE_KEY) !== "closed";
  } catch {
    return true;
  }
};
const saveAsideShown = (shown) => {
  try {
    localStorage.setItem(RIN_ASIDE_KEY, shown ? "open" : "closed");
  } catch {
    // private mode: it just isn't remembered
  }
};

// .../assistant (PMP-194), Rin's page: one screen, never scrolled. Rin's header row, then Rin's chat (PMP-199) filling
// the rest, with the side panel on its right: Needs attention, what the backend's rules found, as tabs (Priorities,
// Delays, Bottlenecks, and Dismissed while "Show dismissed" is on) in the server's order, and the Summaries. On a
// narrow screen the panel is a drawer, opened from the header. Every row explains itself ("Why?") and can be
// dismissed, for the caller only, by everyone who sees the work, Viewers too; Dismissed lists those with Undo.
// Read-only projects can't change that. Not a tab: the Overview stays selected (ProjectPage's OVERVIEW_PAGES) and its
// card is the way in. Priorities (PMP-197) has its own endpoint, which also knows the suggested order and the tasks
// that need no change.
const AssistantPage = ({ workspace, project, writable, onBack, onProjectChanged }) => {
  const canView = canSeeAssistant(project);
  const closed = closedProjectText(project);
  const [showDismissed, setShowDismissed] = useState(false);
  // the header's mark looks around while Rin answers a question below it
  const [pageThinking, setPageThinking] = useState(false);
  const [why, setWhy] = useState(null);
  // the side panel: beside the chat when the surface is wide enough (shown unless hidden, remembered), else a drawer
  const [surfaceRef, surfaceWidth] = useElementWidth();
  const wide = surfaceWidth !== null && surfaceWidth >= ASIDE_MIN_WIDTH;
  const [asideShown, setAsideShown] = useState(readAsideShown);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [asideView, setAsideView] = useState("attention");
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
  // a refusal to prepare the change shows in the same snackbar as a dismissal's result; the text stays while it leaves
  const toast = notice ?? (proposals.error ? { severity: "error", text: proposals.error } : null);
  const shownToast = useLatched(toast);
  const clearToast = () => {
    clearNotice();
    proposals.clearError();
  };

  if (!canView) return <NoWorkAccess />;

  const inline = wide && asideShown;
  const showAside = () => {
    if (wide) {
      setAsideShown(true);
      saveAsideShown(true);
    } else setDrawerOpen(true);
  };
  const hideAside = () => {
    if (wide) {
      setAsideShown(false);
      saveAsideShown(false);
    } else setDrawerOpen(false);
  };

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

  const riskTabs = ASSISTANT_SECTIONS.find((section) => section.tabs)?.tabs ?? [];
  const attentionCount = closed ? undefined : needsAttentionCount(priorities.data?.totalElements, active.data, riskTabs);

  // one panel, beside the chat or in the drawer, never both
  const aside = (
    <Box id={ASIDE_ID} sx={{ height: "100%" }}>
      <RinAside
        view={asideView}
        onViewChange={setAsideView}
        onClose={hideAside}
        needsAttention={
          <NeedsAttention
            closed={closed}
            priorities={priorities}
            active={active}
            dismissed={dismissed}
            showDismissed={showDismissed}
            onShowDismissedChange={setShowDismissed}
            workspace={workspace}
            project={project}
            listsRef={lists}
            onWhy={setWhy}
            renderLinks={renderLinks}
            renderApplies={renderApplies}
            dismissButton={moveButton("Dismiss", "Dismiss", dismiss)}
            undoButton={moveButton("Undo dismissing", "Undo", restore)}
          />
        }
        summaries={<SummariesSection project={project} version={sprintVersion} />}
      />
    </Box>
  );

  return (
    <Box>
      {/* Rin's header, one row so the chat gets the screen: back, the mark, the name and what Rin is for */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 2, minHeight: 36, ...reveal(0) }}>
        <Tooltip title="Back to overview">
          <IconButton aria-label="Back to overview" onClick={onBack} sx={{ ml: -1, color: "text.secondary" }}>
            <ArrowBackIcon />
          </IconButton>
        </Tooltip>
        <RinMark size={32} thinking={pageThinking} />
        <Box sx={{ display: "flex", alignItems: "baseline", columnGap: 1.5, minWidth: 0, flex: 1 }}>
          <Typography variant="h4" component="h1" sx={{ fontSize: 22, lineHeight: 1.3, flexShrink: 0 }}>
            {RIN_NAME}
          </Typography>
          <Typography variant="body2" noWrap sx={{ color: "text.secondary", minWidth: 0, display: { xs: "none", sm: "block" } }}>
            Your assistant for {project.name}. It reads the project&apos;s work and shows where every fact comes from.
          </Typography>
        </Box>
        {/* only while the panel isn't showing: it has its own close button */}
        {!inline && (
          <Button
            variant="outlined"
            startIcon={<ViewSidebarOutlinedIcon />}
            aria-expanded={!wide && drawerOpen}
            aria-controls={ASIDE_ID}
            onClick={showAside}
            sx={{ flexShrink: 0 }}
          >
            <CountLabel text="Needs attention" count={attentionCount} />
          </Button>
        )}
      </Box>

      {/* closed projects keep their chat and summaries, read-only (PMP-199) */}
      <Box ref={surfaceRef} sx={reveal(1)}>
        <ChatSection
          project={project}
          workspace={workspace}
          readOnly={Boolean(closed) || !writable}
          onApplied={onSettled}
          onBusyChange={setPageThinking}
          aside={inline ? aside : null}
        />
      </Box>

      <Drawer
        anchor="right"
        open={!wide && drawerOpen}
        onClose={hideAside}
        slotProps={{ paper: { sx: { width: "min(400px, 100vw)" } } }}
      >
        {!wide && aside}
      </Drawer>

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
