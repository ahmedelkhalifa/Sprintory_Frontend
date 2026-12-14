import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
import ViewTimelineOutlinedIcon from "@mui/icons-material/ViewTimelineOutlined";
import LoadState from "../general/LoadState";
import ConflictsList from "./ConflictsList";
import SprintSelect from "./SprintSelect";
import TimelineChart from "./TimelineChart";
import TimelineFilters, { TimelineFilterChips } from "./TimelineFilters";
import TimelineToolbar from "./TimelineToolbar";
import UnscheduledList from "./UnscheduledList";
import { getSchedule } from "../../api/scheduleApi";
import { getBoard, listProjectMembers } from "../../api/projectsApi";
import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import {
  ALL_SPRINTS,
  DEFAULT_ZOOM,
  EMPTY_TIMELINE_FILTERS,
  ZOOMS,
  conflictTarget,
  hasTimelineFilters,
  scheduleParams,
  sprintFilterSprints,
  timelineSprint,
} from "../../utils/schedule";
import { FADE_IN_SX } from "../../theme/motion";
import { ZOOM_STORAGE_KEY } from "./timelineLayout";

// while something loads: one array, so the chart's parts don't draw again for a new empty one
const NONE = [];

// the most members the backend sends in one page; enough to name every assignee in a course-sized project
const MEMBERS_SIZE = 100;

// the tab is members only; a 404 means the caller isn't (any more)
const SCHEDULE_MESSAGES = { RESOURCE_NOT_FOUND: "Only members of this project can see its timeline." };
// the filters' choices failed: always this sentence, since the backend's own message wouldn't say what is missing
const CONTEXT_ERROR = "Couldn't load the members, statuses and sprints, so the filters and the assignees may be incomplete.";

// how long a row picked from the conflicts stays highlighted
const HIGHLIGHT_MS = 2500;
// coming back to the tab reloads at most once in this time (the tab showing and the window's focus both say so)
const RETURN_RELOAD_GAP_MS = 1000;

const storedZoom = () => {
  try {
    const saved = localStorage.getItem(ZOOM_STORAGE_KEY);
    return ZOOMS[saved] ? saved : DEFAULT_ZOOM;
  } catch {
    return DEFAULT_ZOOM; // storage blocked: the default each time
  }
};

// what the chart needs besides the schedule: the members (to show assignees, and the assignee filter), the board's
// columns (the status filter) and, in Scrum, the ended sprints (the history) for the sprint selector, since their
// finished tasks keep their sprint. The planned and active ones load on their own: the schedule waits for them
const loadContext = async (project, signal) => {
  const [board, members, ended] = await Promise.all([
    getBoard(project.id, signal),
    listProjectMembers(project.id, { size: MEMBERS_SIZE }, signal),
    project.template === "SCRUM" ? listAllEndedSprints(project.id, signal) : [],
  ]);
  return { columns: board.columns, members: members.content, ended };
};

// a centered message in place of the chart
const Message = ({ title, text, children }) => (
  <Paper elevation={0} sx={{ border: 1, borderColor: "divider", p: { xs: 4, sm: 6 }, textAlign: "center", ...FADE_IN_SX }}>
    <ViewTimelineOutlinedIcon sx={{ fontSize: 40, color: "text.disabled" }} />
    <Typography variant="h6" sx={{ mt: 1 }}>
      {title}
    </Typography>
    <Typography sx={{ mt: 0.5, maxWidth: 520, mx: "auto", color: "text.secondary" }}>
      {text}
    </Typography>
    {children}
  </Paper>
);

/**
 * The project's Timeline tab (PMP-48, backend docs/schedule-docs.md), for members, in Scrum and Kanban: one bar per
 * scheduled task on a date axis (TimelineChart, which fills the rest of the screen), with dependency arrows, milestone
 * diamonds, zoom, Today and filters (TimelineFilters, the backend filters). The backend finds the conflicts; they are
 * painted red and listed behind a toolbar button (ConflictsList), where picking one scrolls to it; so are the tasks
 * without dates (UnscheduledList). In Scrum it shows the running sprint first (every sprint when none runs), and the
 * selector on the toolbar (SprintSelect) picks another one or all of them, kept in the url (`?sprint=`, timelineSprint);
 * the lists behind the buttons follow it. The chart is view-only for everyone: dates are changed on the task page, which a
 * bar opens in a new tab; coming back to this tab loads the schedule again. `taskVersion` changes when a task is
 * created from the project header, and the schedule loads again too.
 */
const TimelineTab = ({ workspace, project, taskVersion }) => {
  const [filters, setFilters] = useState(EMPTY_TIMELINE_FILTERS);
  const [zoom, setZoom] = useState(storedZoom);
  const chart = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const context = useAsync((signal) => loadContext(project, signal), [project.id], { fallback: CONTEXT_ERROR });

  // the sprint to show: known once the running one is, so the first thing on screen is already the right sprint. If
  // the sprints fail to load, every sprint
  const scrum = project.template === "SCRUM";
  const current = useAsync((signal) => listSprints(project.id, signal), [project.id], { enabled: scrum, fallback: CONTEXT_ERROR });
  const sprintsReady = !scrum || Boolean(current.data || current.error);
  const sprints = sprintFilterSprints(current.data ?? NONE, context.data?.ended ?? NONE);
  const sprintId = scrum ? timelineSprint(searchParams.get("sprint"), sprints, Boolean(current.data && context.data)) : null;
  // picking the running sprint goes back to the default, so the link stays "the current sprint" when the next one starts
  const pickSprint = (id) =>
    setSearchParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (id === null) next.set("sprint", ALL_SPRINTS);
        else if (id === timelineSprint(null, sprints)) next.delete("sprint");
        else next.set("sprint", String(id));
        return next;
      },
      { replace: true },
    );

  const params = scheduleParams({ ...filters, sprintId });
  // the answer remembers its sprint: the last one stays on screen while the next loads
  const load = (signal) => getSchedule(project.id, params, signal).then((data) => ({ ...data, sprintId }));
  const state = useAsync(load, [project.id, params, taskVersion], {
    enabled: sprintsReady,
    fallback: "Couldn't load the timeline. Please try again.",
    messages: SCHEDULE_MESSAGES,
  });
  // while new filters load, the last answer stays on screen (the toolbar's line shows the wait) instead of a skeleton
  const [last, setLast] = useState(null);
  if (state.data && state.data !== last) setLast(state.data);
  const schedule = state.data ?? (state.error ? null : last);

  // a bar opens its task in a new browser tab (or a window beside this one), where its dates may change: coming back
  // here (the tab shows again, or the window gets the focus back) loads the schedule again, so the bars and the
  // conflicts are current (AC 21). One return can fire both; the second within a second is skipped, and so is the
  // focus a page gets right after it opens
  const { reload: reloadSchedule } = state;
  const { reload: reloadSprints } = current;
  // the sprints too: one may have been started or completed meanwhile
  const reload = useCallback(() => {
    reloadSchedule();
    reloadSprints();
  }, [reloadSchedule, reloadSprints]);
  useEffect(() => {
    let lastReload = Date.now();
    const comeBack = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastReload < RETURN_RELOAD_GAP_MS) return;
      lastReload = Date.now();
      reload();
    };
    document.addEventListener("visibilitychange", comeBack);
    window.addEventListener("focus", comeBack);
    return () => {
      document.removeEventListener("visibilitychange", comeBack);
      window.removeEventListener("focus", comeBack);
    };
  }, [reload]);

  // the conflict's row, briefly highlighted (a new object each pick, so picking it again starts the time again)
  const [highlight, setHighlight] = useState(null);
  useEffect(() => {
    if (!highlight) return undefined;
    const timer = setTimeout(() => setHighlight(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlight]);

  const selectConflict = (conflict) => {
    const taskId = conflictTarget(conflict, new Set(schedule.tasks.map((task) => task.id)));
    if (taskId == null) return;
    setHighlight({ taskId });
    chart.current?.scrollToRow(taskId);
  };

  const retryChoices = () => {
    if (context.error) context.reload();
    if (current.error) current.reload();
  };

  const changeZoom = (value) => {
    setZoom(value);
    try {
      localStorage.setItem(ZOOM_STORAGE_KEY, value);
    } catch {
      // not remembered; the zoom still changes
    }
  };

  const scheduled = schedule?.tasks.length > 0;
  const filtering = hasTimelineFilters(filters);
  // the filters with a chip; Hide done shows on its own button
  const picking = hasTimelineFilters({ ...filters, hideDone: false });
  const columns = context.data?.columns ?? NONE;
  // what the filter groups are made of; the milestones come with the schedule
  const filterOptions = {
    ...context.data,
    milestones: schedule?.milestones ?? [],
  };
  // the backend sends the whole project's, whatever the filters (schedule-docs §2); a sprint's own when one is shown
  const shownSprint = schedule?.sprintId ?? null;
  const unscheduled = (schedule?.unscheduled ?? NONE).filter((task) => shownSprint === null || task.sprintId === shownSprint);

  let content;
  if (!schedule) {
    content = (
      <Paper elevation={0} sx={{ border: 1, borderColor: "divider" }}>
        <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={6} />
      </Paper>
    );
  } else if (!scheduled && filtering) {
    content = (
      <Message title="No scheduled tasks match these filters" text="Try other filters, or show every task again.">
        <Button variant="outlined" onClick={() => setFilters(EMPTY_TIMELINE_FILTERS)} sx={{ mt: 2 }}>
          Clear filters
        </Button>
      </Message>
    );
  } else if (!scheduled && shownSprint !== null) {
    content = (
      <Message
        title={`Nothing scheduled in ${sprints.find((sprint) => sprint.id === shownSprint)?.name ?? "this sprint"}`}
        text="None of its tasks have a start and a due date yet. You can also look at every sprint."
      >
        <Button variant="outlined" onClick={() => pickSprint(null)} sx={{ mt: 2 }}>
          Show all sprints
        </Button>
      </Message>
    );
  } else if (!scheduled) {
    content = (
      <Message
        title="Nothing on the timeline yet"
        text="Give a task a start date and a due date on its page, and it shows here as a bar from start to due."
      />
    );
  } else {
    content = (
      <TimelineChart
        // another sprint opens on its own dates
        key={schedule.sprintId ?? ALL_SPRINTS}
        ref={chart}
        workspace={workspace}
        project={project}
        schedule={schedule}
        zoom={zoom}
        members={context.data?.members ?? NONE}
        columns={columns}
        highlightId={highlight?.taskId}
      />
    );
  }

  return (
    <Stack spacing={2}>
      <TimelineToolbar
        zoom={zoom}
        onZoomChange={changeZoom}
        onToday={() => chart.current?.scrollToToday()}
        onRefresh={reload}
        todayDisabled={!scheduled}
        loading={state.loading && Boolean(schedule)}
        chips={picking && <TimelineFilterChips filters={filters} onChange={setFilters} options={filterOptions} />}
      >
        {scrum && <SprintSelect value={sprintId} sprints={sprints} loading={!sprintsReady} onChange={pickSprint} />}
        <TimelineFilters filters={filters} onChange={setFilters} options={filterOptions} />
        {/* nothing is on the chart to scroll to while the filters hide every task */}
        {scheduled && <ConflictsList conflicts={schedule.conflicts ?? []} onSelect={selectConflict} />}
        {schedule && (
          <UnscheduledList
            workspace={workspace}
            project={project}
            tasks={unscheduled}
            columns={columns}
            canEditDates={Boolean(schedule.canEditDates)}
          />
        )}
      </TimelineToolbar>
      {/* the chart doesn't need them, so it still shows; only the filters and the avatars miss them */}
      {(context.error || current.error) && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={retryChoices}>
              Try again
            </Button>
          }
        >
          {CONTEXT_ERROR}
        </Alert>
      )}
      {content}
    </Stack>
  );
};

export default TimelineTab;
