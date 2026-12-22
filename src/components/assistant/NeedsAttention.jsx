import { useState } from "react";
import { Alert, Box, FormControlLabel, Switch, Tab, Tabs } from "@mui/material";
import CountLabel from "./CountLabel";
import InsightRow from "./InsightRow";
import PrioritySection, { ShowAllTasks } from "./PrioritySection";
import { SECTION_TABS_SX } from "./rinLayout";
import { ASSISTANT_SECTIONS, sectionInsights } from "../../utils/insight";
import { priorityInsight } from "../../utils/priority";
import LoadState from "../general/LoadState";

// rows sit on the panel's edge, like its tabs
const ROW_PX = 0;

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

// Rin's page's Needs attention, in the side panel beside the chat: what the backend's rules found, as tabs
// (Priorities, Delays, Bottlenecks, and Dismissed while "Show dismissed" is on), each with its count, in the server's
// order. `priorities` comes from usePriorities, `active` / `dismissed` from useInsightLists; the render functions give
// a row its links, Apply buttons and Dismiss / Undo. `listsRef` takes the focus when a row leaves. A completed or
// archived project says so instead (`closed`).
const NeedsAttention = ({
  closed,
  priorities,
  active,
  dismissed,
  showDismissed,
  onShowDismissedChange,
  workspace,
  project,
  listsRef,
  onWhy,
  renderLinks,
  renderApplies,
  dismissButton,
  undoButton,
}) => {
  const [tabId, setTabId] = useState("priorities");

  if (closed) return <Alert severity="info">{closed}</Alert>;

  const prioritySection = ASSISTANT_SECTIONS.find((section) => section.id === "priorities");
  const riskTabs = ASSISTANT_SECTIONS.find((section) => section.tabs)?.tabs ?? [];
  const tabs = [
    { id: "priorities", title: prioritySection.title, count: priorities.data?.totalElements },
    ...riskTabs.map((tab) => ({
      id: tab.id,
      title: tab.title,
      count: active.data ? sectionInsights(active.data, tab).length : undefined,
      tab,
    })),
    ...(showDismissed
      ? [{ id: "dismissed", title: "Dismissed", count: dismissed.data ? (dismissed.data.insights ?? []).length : undefined }]
      : []),
  ];
  const shownTab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const isDismissed = shownTab.id === "dismissed";

  return (
    <Box ref={listsRef} tabIndex={-1} role="group" aria-label="Needs attention" sx={{ outline: "none" }}>
      <Tabs
        value={shownTab.id}
        onChange={(_, value) => setTabId(value)}
        aria-label="Needs attention"
        variant="scrollable"
        scrollButtons={false}
        sx={SECTION_TABS_SX}
      >
        {tabs.map((t) => (
          <Tab
            key={t.id}
            value={t.id}
            id={`attention-tab-${t.id}`}
            aria-controls="attention-panel"
            label={<CountLabel text={t.title} count={t.count} />}
          />
        ))}
      </Tabs>
      {/* the switches under the tabs: the panel is too narrow to put them beside */}
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, pt: 0.5 }}>
        <FormControlLabel
          control={<Switch size="small" checked={showDismissed} onChange={(e) => onShowDismissedChange(e.target.checked)} />}
          label="Show dismissed"
          slotProps={{ typography: { variant: "body2", sx: { color: "text.secondary" } } }}
          sx={{ mr: 0 }}
        />
        {shownTab.id === "priorities" && <ShowAllTasks priorities={priorities} />}
      </Box>
      <Box role="tabpanel" id="attention-panel" aria-labelledby={`attention-tab-${shownTab.id}`}>
        {shownTab.id === "priorities" ? (
          <PrioritySection
            label={prioritySection.title}
            empty={prioritySection.empty}
            priorities={priorities}
            workspace={workspace}
            project={project}
            px={ROW_PX}
            onWhy={(row) => onWhy(priorityInsight(row))}
            renderApplies={(row) => renderApplies(priorityInsight(row))}
            renderAction={(row) => (row.dismissed ? undoButton : dismissButton)(priorityInsight(row))}
          />
        ) : (
          <Box sx={{ pt: 1 }}>
            <InsightList
              label={`Needs attention: ${shownTab.title}`}
              state={isDismissed ? dismissed : active}
              insights={isDismissed ? (dismissed.data?.insights ?? []) : sectionInsights(active.data, shownTab.tab)}
              empty={isDismissed ? "You haven't dismissed anything that still applies." : shownTab.tab.empty}
              onWhy={onWhy}
              renderLinks={renderLinks}
              renderApplies={renderApplies}
              renderAction={isDismissed ? undoButton : dismissButton}
            />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default NeedsAttention;
