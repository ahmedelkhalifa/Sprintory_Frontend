import { Box, FormControlLabel, Switch, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import { segmentedSx } from "../general/segmentedSx";
import PriorityRow from "./PriorityRow";
import RinMark from "./rin/RinMark";
import { RIN_NAME } from "../../utils/assistantChat";
import { fromNow } from "../../utils/format";
import { AI_ORDER_LIMIT, PRIORITY_ORDERS, aiOrderFallbackText, aiOrderRows } from "../../utils/priority";

const switchSx = {
  slotProps: { typography: { variant: "body2", sx: { color: "text.secondary" } } },
  sx: { mr: 0, flexShrink: 0 },
};

// "Show all tasks", under the tabs while Priorities is open; then "My tasks" for Rin's order of the caller's own
export const ShowAllTasks = ({ priorities }) => (
  <>
    <FormControlLabel
      control={<Switch size="small" checked={priorities.showAll} onChange={(e) => priorities.setShowAll(e.target.checked)} />}
      label="Show all tasks"
      {...switchSx}
    />
    {priorities.showAll && (
      <FormControlLabel
        control={<Switch size="small" checked={priorities.mine} onChange={(e) => priorities.setMine(e.target.checked)} />}
        label="My tasks"
        {...switchSx}
      />
    )}
  </>
);

// "Dec 22, 2026, 9:15 AM", for the tooltip
const exactTime = (date) => new Date(date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

const Quiet = ({ children }) => (
  <Typography variant="body2" sx={{ color: "text.secondary", minWidth: 0 }}>
    {children}
  </Typography>
);

// one quiet line over the list of all tasks about Rin's order: still coming, who ordered it (with the Rin / score
// switch), or why it's the score order
const OrderLine = ({ priorities }) => {
  const { aiOrder, order, setOrder, mine } = priorities;
  const data = aiOrder.data;
  let content = null;
  if (!data && aiOrder.loading) {
    content = (
      <>
        <RinMark size={18} thinking />
        <Quiet>{RIN_NAME} is ordering the tasks…</Quiet>
      </>
    );
  } else if (!data && aiOrder.error && !mine) {
    content = <Quiet>{aiOrder.error}</Quiet>;
  } else if (data?.source === "AI") {
    content = (
      <>
        <RinMark size={18} />
        <Tooltip title={data.orderedAt ? exactTime(data.orderedAt) : ""}>
          <Box component="span" sx={{ minWidth: 0 }}>
            <Quiet>
              Ordered by {RIN_NAME}
              {data.orderedAt && ` ${fromNow(data.orderedAt)}`}
            </Quiet>
          </Box>
        </Tooltip>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={order}
          onChange={(_, value) => value && setOrder(value)}
          aria-label="Order"
          sx={{ ...segmentedSx(28), ml: "auto", flexShrink: 0 }}
        >
          <ToggleButton value={PRIORITY_ORDERS.RIN}>{RIN_NAME}&apos;s order</ToggleButton>
          <ToggleButton value={PRIORITY_ORDERS.SCORE}>Score order</ToggleButton>
        </ToggleButtonGroup>
      </>
    );
  } else if (aiOrderFallbackText(data)) {
    content = <Quiet>{aiOrderFallbackText(data)}</Quiet>;
  }
  return (
    <Box aria-live="polite" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, minHeight: content ? 32 : 0, pt: content ? 0.5 : 0 }}>
      {content}
    </Box>
  );
};

// Rin's page's Priorities (PMP-197), the first tab of Needs attention (NeedsAttention): the tasks whose facts justify a higher priority,
// in the backend's suggested order, or every open task with its score when "Show all tasks" is on. Then the score list
// shows at once and Rin's order (ai-docs.md §12.12) replaces it when it arrives, each task with Rin's reason; "My tasks"
// always comes from that answer, since the score list can't filter by person. `priorities` comes from usePriorities;
// `renderAction(row)` gives a suggestion its Dismiss / Undo button, `renderApplies(row)` its Apply buttons
const PrioritySection = ({ label, empty, priorities, workspace, project, px, onWhy, renderAction, renderApplies }) => {
  const { data, error, reload, showAll, setPage, aiOrder, mine, order } = priorities;
  const rinOrdered = showAll && aiOrder.data?.source === "AI";
  const fromOrder = showAll && (mine || (rinOrdered && order === PRIORITY_ORDERS.RIN));
  const scoreRows = data?.content ?? [];
  const rows = fromOrder
    ? aiOrderRows(aiOrder.data, scoreRows, { byScore: !rinOrdered || order === PRIORITY_ORDERS.SCORE })
    : scoreRows;
  const loading = fromOrder ? !aiOrder.data && !aiOrder.error : !data && !error;
  const shownError = fromOrder ? aiOrder.error : error;
  const emptyMessage = mine ? "You have no open tasks to score." : showAll ? "No open tasks to score." : empty;
  // Rin orders only the top of the list; the score order has the rest
  const more = fromOrder && !mine && data?.totalElements > rows.length;

  return (
    <Box sx={{ pt: 1 }}>
      {showAll && <OrderLine priorities={priorities} />}
      <LoadState
        loading={loading}
        error={shownError}
        onRetry={fromOrder ? aiOrder.reload : reload}
        isEmpty={rows.length === 0}
        emptyMessage={emptyMessage}
        rows={2}
        avatar={false}
      >
        <Box component="ul" aria-label={label} sx={{ m: 0, p: 0 }}>
          {rows.map((row, index) => (
            <PriorityRow
              key={row.taskId}
              row={row}
              workspace={workspace}
              project={project}
              px={px}
              divider={index < rows.length - 1}
              onWhy={row.explanation ? onWhy : null}
              action={row.insightKey && renderAction(row)}
              applies={renderApplies ? renderApplies(row) : []}
            />
          ))}
        </Box>
        {more && (
          <Typography variant="caption" component="p" sx={{ color: "text.secondary", px, pt: 1 }}>
            {RIN_NAME} orders the first {AI_ORDER_LIMIT} tasks. Score order lists all {data.totalElements}.
          </Typography>
        )}
        {!fromOrder && data?.totalPages > 1 && (
          <Pager
            page={data.page}
            size={data.size}
            total={data.totalElements}
            totalPages={data.totalPages}
            shown={rows.length}
            noun={showAll ? "task" : "suggestion"}
            onPageChange={setPage}
            sx={{ px }}
          />
        )}
      </LoadState>
    </Box>
  );
};

export default PrioritySection;
