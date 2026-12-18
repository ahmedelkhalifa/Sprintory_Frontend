import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Tab, Tabs, Typography } from "@mui/material";
import DotLabel from "../general/DotLabel";
import ToneChip from "../general/ToneChip";
import AssigneeFace from "../tasks/AssigneeFace";
import { reportAssignees } from "../../utils/task";
import { memberLabel } from "../../utils/people";
import { hoverTransition } from "../../theme/motion";
import { formatEstimate, taskPath } from "../../utils/task";
import { SPRINT_TASK_OUTCOMES, sprintTaskTabs, sprintTaskTotals } from "../../utils/sprintReport";

const NUMBER_SX = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

// one grid for the column names and the rows, like the Backlog's table; a narrow one (a phone) gives each task three
// short lines instead: key and points, the title, how it ended and whose it was
const WIDE = "@container (min-width: 640px)";
const GRID_SX = {
  display: "grid",
  alignItems: "center",
  columnGap: 2,
  px: 1.5,
  [WIDE]: {
    gridTemplateColumns: "60px minmax(0, 3.2fr) minmax(112px, 1fr) minmax(128px, 1.25fr) 56px",
    gridTemplateAreas: "'key title outcome person points'",
  },
};
const area = (name) => ({ gridArea: name, minWidth: 0 });

const HeadCell = ({ name, children, sx }) => (
  <Typography role="columnheader" variant="caption" sx={{ ...area(name), color: "text.secondary", ...sx }}>
    {children}
  </Typography>
);

// the whole row opens its task (the title's link is stretched over it); a deleted task is only words
const TaskRow = ({ row, to }) => {
  const outcome = SPRINT_TASK_OUTCOMES[row.outcome];
  // the report has one name per person, UserAvatar takes a member
  const assignees = reportAssignees(row);

  return (
    <Box
      role="row"
      sx={{
        ...GRID_SX,
        position: "relative",
        rowGap: 0.75,
        py: 1.25,
        gridTemplateColumns: "auto minmax(0, 1fr) auto",
        gridTemplateAreas: "'key key points' 'title title title' 'outcome person person'",
        borderBottom: 1,
        borderColor: "divider",
        transition: hoverTransition("background-color"),
        ...(to && { "&:hover": { bgcolor: "action.hover" } }),
        [WIDE]: { ...GRID_SX[WIDE], minHeight: 44, py: 0 },
      }}
    >
      <Typography role="cell" variant="body2" noWrap sx={{ ...area("key"), ...NUMBER_SX, color: "text.secondary" }}>
        {row.key}
      </Typography>
      <Box role="cell" sx={{ ...area("title"), display: "flex", alignItems: "center", gap: 1 }}>
        {to ? (
          <Link
            component={RouterLink}
            to={to}
            underline="none"
            variant="body1"
            sx={{
              color: row.outcome === "completed" ? "text.secondary" : "text.primary",
              fontWeight: 500,
              overflowWrap: "anywhere",
              "&::after": { content: '""', position: "absolute", inset: 0 },
              [WIDE]: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
            }}
          >
            {row.title}
          </Link>
        ) : (
          <Typography variant="body1" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
            {row.title}
          </Typography>
        )}
        {row.deleted && <ToneChip tag label="Deleted" />}
        {row.added && (
          <Typography variant="caption" component="span" sx={{ flexShrink: 0, color: "text.secondary" }}>
            Added after start
          </Typography>
        )}
      </Box>
      <Box role="cell" sx={area("outcome")}>
        {outcome && <DotLabel label={outcome.label} tone={outcome.tone} />}
      </Box>
      <Box role="cell" sx={{ ...area("person"), display: "flex", alignItems: "center", gap: 1 }}>
        <AssigneeFace assignees={assignees} />
        <Typography variant="body2" noWrap sx={{ color: "text.secondary" }}>
          {assignees.map(memberLabel).join(", ") || "Unassigned"}
        </Typography>
      </Box>
      <Typography
        role="cell"
        variant="body2"
        sx={{ ...area("points"), ...NUMBER_SX, textAlign: "center", fontWeight: 500, color: row.points == null ? "text.disabled" : "text.primary" }}
      >
        {row.points == null ? "–" : formatEstimate(row.points)}
        {/* the narrow row has no column name over it */}
        <Box component="span" sx={{ color: "text.secondary", fontWeight: 400, [WIDE]: { display: "none" } }}>
          {row.points == null ? "" : row.points === 1 ? " pt" : " pts"}
        </Box>
      </Typography>
    </Box>
  );
};

// The sprint's tasks as tabs (All, Done, Carried over / Not done yet, Removed, Added after start) over one table
const SprintTasks = ({ report, workspace, project, sx }) => {
  const tabs = sprintTaskTabs(report);
  const [tabId, setTabId] = useState("all");
  const tab = tabs.find((item) => item.id === tabId) ?? tabs[0];
  const totals = sprintTaskTotals(tab.items);

  return (
    <Box component="section" aria-label="Sprint tasks" sx={{ containerType: "inline-size", ...sx }}>
      <Tabs
        value={tab.id}
        onChange={(_, value) => setTabId(value)}
        variant="scrollable"
        scrollButtons={false}
        aria-label="Sprint tasks"
        sx={{
          // the hairline is drawn inside the tabs, so the selected tab's underline sits on it
          boxShadow: (theme) => `inset 0 -1px 0 ${theme.palette.divider}`,
          "& .MuiTabs-list": { gap: 3 },
        }}
      >
        {tabs.map((item) => (
          <Tab
            key={item.id}
            value={item.id}
            disableRipple
            label={
              <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.75 }}>
                {item.label}
                <Box component="span" sx={{ typography: "caption", color: "text.secondary", ...NUMBER_SX }}>
                  {item.items.length}
                </Box>
              </Box>
            }
            sx={{ minWidth: 0, px: 0 }}
          />
        ))}
      </Tabs>

      {tab.items.length === 0 ? (
        <Typography variant="body1" sx={{ py: 5, textAlign: "center", color: "text.secondary" }}>
          No tasks in this group.
        </Typography>
      ) : (
        <>
          <Box role="table" aria-label={`${tab.label} tasks`}>
            <Box role="row" sx={{ ...GRID_SX, py: 1, borderBottom: 1, borderColor: "divider", display: "none", [WIDE]: { ...GRID_SX[WIDE], display: "grid" } }}>
              <HeadCell name="key">Key</HeadCell>
              <HeadCell name="title">Task</HeadCell>
              <HeadCell name="outcome">Outcome</HeadCell>
              <HeadCell name="person">Assignee</HeadCell>
              <HeadCell name="points" sx={{ textAlign: "center" }}>
                Points
              </HeadCell>
            </Box>
            {tab.items.map((row) => (
              <TaskRow key={row.taskId} row={row} to={row.deleted ? null : taskPath(workspace, project, row.taskId)} />
            ))}
          </Box>
          <Typography variant="body2" sx={{ px: 1.5, pt: 1.25, color: "text.secondary", textAlign: "right" }}>
            {totals.count} · {totals.points}
          </Typography>
        </>
      )}
    </Box>
  );
};

export default SprintTasks;
