import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Paper, Tooltip, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import Facts from "../general/Facts";
import SprintState from "../tasks/SprintState";
import StageBar from "../tasks/StageBar";
import DayStrip from "./DayStrip";
import ScopeChanges from "./ScopeChanges";
import { TASK_STAGES } from "../../constants/tasks";
import { formatDateRange } from "../../utils/format";
import { sprintDays } from "../../utils/myWork";
import { projectTabPath } from "../../utils/project";
import { sprintDayCount, sprintFacts, workByStage } from "../../utils/sprint";
import { formatEstimate } from "../../utils/task";
import SummarizeSprintButton from "../assistant/summary/SummarizeSprintButton";

const padSx = { p: { xs: 2, sm: 3 } };

// one bar with its name before it and its number after it (under it on phones), so the bars of two lines start and
// end at the same place and can be compared
const BarLine = ({ label, strong, rest, tone, children }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "48px minmax(0, 1fr)", sm: "48px minmax(0, 1fr) 176px" },
      columnGap: 2,
      rowGap: 0.5,
      alignItems: "center",
    }}
  >
    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      {label}
    </Typography>
    {children}
    <Typography
      variant="body2"
      sx={{ gridColumn: { xs: 2, sm: "auto" }, color: tone ?? "text.secondary", fontVariantNumeric: "tabular-nums" }}
    >
      <Box component="span" sx={{ color: tone ?? "text.primary", fontWeight: 600 }}>
        {strong}
      </Box>{" "}
      {rest}
    </Typography>
  </Box>
);

// The Sprints tab's active sprint, one card: name, state and dates, the goal, then its work (live from the tasks on the
// board: by points, or by tasks while nothing is estimated) right above its days, so the two compare at a glance, and a
// line of facts. Beside them (under them on narrow screens) what was added or taken out since the start. Read-only: the
// sprint is completed or cancelled from the Board. `tasks` are the sprint's, `allTasks` the project's (for the titles of
// the ones taken out); `overdue` is the board's `activeSprint.overdue`.
const CurrentSprintPanel = ({ workspace, project, sprint, tasks, allTasks, members, overdue }) => {
  const days = sprintDays(sprint);
  const dayCount = sprintDayCount(days, overdue);
  const work = workByStage(tasks);
  const stages = Object.values(TASK_STAGES)
    .map((stage) => `${stage.label} ${formatEstimate(work[stage.value])}`)
    .join(" · ");

  return (
    <Paper
      elevation={0}
      sx={{
        border: 1,
        borderColor: "divider",
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 360px" },
      }}
    >
      <Box sx={{ ...padSx, display: "flex", flexDirection: "column" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 3, rowGap: 0.5 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.25, minWidth: 0 }}>
            {/* as strong as a sprint's name in the Backlog */}
            <Typography
              variant="h6"
              component="h2"
              sx={{ fontSize: 18, lineHeight: 1.3, letterSpacing: "-0.015em", overflowWrap: "anywhere" }}
            >
              {sprint.name}
            </Typography>
            <SprintState status={sprint.status} />
          </Box>
          <Typography variant="body2" sx={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
            {formatDateRange(sprint.startDate, sprint.endDate) || "No dates"}
          </Typography>
        </Box>

        {/* what the sprint is for leads, a step above the body text */}
        <Typography
          sx={{
            mt: 1,
            fontSize: 16,
            lineHeight: 1.5,
            maxWidth: "65ch",
            overflowWrap: "anywhere",
            color: sprint.goal ? "text.primary" : "text.secondary",
          }}
        >
          {sprint.goal || "No goal set."}
        </Typography>

        <Box sx={{ my: 3, display: "grid", gap: 1.75 }}>
          <BarLine
            label={work.byPoints ? "Points" : "Tasks"}
            strong={formatEstimate(work.DONE)}
            rest={`of ${formatEstimate(work.total)} done`}
          >
            <Tooltip title={work.total ? `${stages} (${work.byPoints ? "pts" : "tasks"})` : ""}>
              <Box>
                <StageBar board={work} progress height={10} />
              </Box>
            </Tooltip>
          </BarLine>
          {dayCount && (
            <BarLine label="Days" strong={dayCount.strong} rest={dayCount.rest} tone={dayCount.late ? "error.main" : undefined}>
              <DayStrip days={days} label={`${dayCount.strong} ${dayCount.rest}`.trim()} height={10} quiet />
            </BarLine>
          )}
        </Box>

        <Box sx={{ mt: "auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
          <Box sx={{ flex: "1 1 200px", minWidth: 0 }}>
            <Facts facts={sprintFacts(sprint)} />
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <SummarizeSprintButton project={project} sprint={sprint} />
            <Button
              component={RouterLink}
              to={projectTabPath(workspace, project, "board")}
              variant="outlined"
              size="small"
              endIcon={<ArrowForwardRoundedIcon />}
              sx={{ flexShrink: 0 }}
            >
              Open board
            </Button>
          </Box>
        </Box>
      </Box>

      <Box sx={{ ...padSx, minWidth: 0, borderStyle: "solid", borderColor: "divider", borderWidth: { xs: "1px 0 0", lg: "0 0 0 1px" } }}>
        <ScopeChanges
          key={sprint.id}
          workspace={workspace}
          project={project}
          sprintId={sprint.id}
          members={members}
          tasks={allTasks}
        />
      </Box>
    </Paper>
  );
};

export default CurrentSprintPanel;
