import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Avatar,
  Box,
  Button,
  ButtonBase,
  Link,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import SearchField from "../general/SearchField";
import TimeReportEntry from "../timelog/TimeReportEntry";
import { useOwnEntryActions } from "../timelog/useOwnEntryActions";
import { getProjectTimeReport } from "../../api/timeEntriesApi";
import ExportButton from "./ExportButton";
import { exportProjectReport } from "../../api/exportsApi";
import { withoutPaging } from "../../utils/reportExport";
import { listMilestones } from "../../api/milestonesApi";
import { listAllEndedSprints, listSprints } from "../../api/sprintsApi";
import { useAuth } from "../../context/AuthContext";
import { useAnyTimeLogged } from "../../hooks/useTimeLogged";
import { useAsync } from "../../hooks/useAsync";
import { useKeptData } from "../../hooks/useKeptData";
import { PERMISSIONS } from "../../constants/projects";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { formatDate, formatMinutes } from "../../utils/format";
import { initials } from "../../utils/people";
import { can, isProjectArchived, isProjectCompleted } from "../../utils/project";
import { sprintFilterSprints } from "../../utils/schedule";
import { taskPath } from "../../utils/task";
import {
  TIME_REPORT_PAGE_SIZE,
  defaultTimeRange,
  entryCountLabel,
  groupTimeEntries,
  hasTimeFilters,
  isEmptyReport,
  isOwnEntry,
  lastPageIfPast,
  timeReportParams,
  userOptions,
  validateTimeRange,
} from "../../utils/timeReport";
import { isWorkspaceArchived } from "../../utils/workspace";
import { reveal } from "../../theme/motion";
import { useReloadOnFocus } from "./useReloadOnFocus";

// the backend's own messages say it best for a 400 (a bad filter); a 403 or 404 means the caller's access changed
const REPORT_MESSAGES = {
  ...TIME_ERROR_MESSAGES,
  ACCESS_DENIED: "You can't see these entries.",
  RESOURCE_NOT_FOUND: "Only members of this project can see its time.",
  BAD_REQUEST: null,
};
const OPTIONS_ERROR = "Couldn't load the sprints and milestones, so those filters may be incomplete.";
const EMPTY_TEXT = "No time logged in this period.";
const SEARCH_DELAY_MS = 300;

// the filters' choices: the project's milestones and, in Scrum, every sprint (ended ones too: their finished tasks
// keep their sprint)
const loadFilterOptions = async (project, signal) => {
  const scrum = project.template === "SCRUM";
  const [current, ended, milestones] = await Promise.all([
    scrum ? listSprints(project.id, signal) : [],
    scrum ? listAllEndedSprints(project.id, signal) : [],
    listMilestones(project.id, signal),
  ]);
  return { sprints: sprintFilterSprints(current, ended), milestones: milestones?.milestones ?? [] };
};

const FIELD_SX = { minWidth: { xs: "100%", sm: 170 }, "& .MuiOutlinedInput-root": { bgcolor: "background.paper" } };

const FilterSelect = ({ label, value, onChange, allLabel, options }) => (
    <TextField select size="small" label={label} value={value} onChange={(e) => onChange(e.target.value)} sx={FIELD_SX}>
      <MenuItem value="">{allLabel}</MenuItem>
      {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
      ))}
    </TextField>
);

// one person of the overview: their total for the period; picking them opens their entries
const PersonRow = ({ user, totalMinutes, onPick }) => (
    <ButtonBase
        onClick={onPick}
        sx={{
          display: "flex",
          width: "100%",
          gap: 1.5,
          px: 2,
          py: 1.25,
          justifyContent: "flex-start",
          textAlign: "left",
          borderTop: 1,
          borderColor: "divider",
        }}
    >
      <Avatar sx={{ width: 30, height: 30, fontSize: 12, bgcolor: "avatar.slate", color: "common.white" }}>
        {initials(user.name)}
      </Avatar>
      <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>{user.name}</Typography>
      <Typography>{formatMinutes(totalMinutes)}</Typography>
      <ChevronRightIcon fontSize="small" sx={{ color: "text.secondary" }} />
    </ButtonBase>
);

// one group of a person's entries (a task or a day): its full total, then the entries this page holds of it
const TimeGroup = ({ group, byTask, workspace, project, ownActions, userId }) => (
    <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden" }}>
      <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, px: 2, py: 1.25, bgcolor: "background.default" }}>
        <Typography sx={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>
          {byTask ? (
              <>
                <Link component={RouterLink} to={taskPath(workspace, project, group.taskId)} underline="hover" color="inherit">
                  {group.taskKey}
                </Link>{" "}
                · {group.taskTitle}
              </>
          ) : (
              formatDate(group.workDate)
          )}
        </Typography>
        {group.totalMinutes != null && <Typography>{formatMinutes(group.totalMinutes)}</Typography>}
      </Box>
      {group.entries.length > 0 ? (
          <Box sx={{ px: 2 }}>
            {group.entries.map((entry) => (
                <TimeReportEntry
                    key={entry.id}
                    entry={entry}
                    showDate={byTask}
                    showTask={!byTask}
                    workspace={workspace}
                    project={project}
                    actions={isOwnEntry(entry, userId) ? ownActions : null}
                />
            ))}
          </Box>
      ) : (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1, borderTop: 1, borderColor: "divider" }}>
            Its entries are on another page.
          </Typography>
      )}
    </Paper>
);

/**
 * The Time report of a project (PMP-50, backend time-reporting-docs; Reports → Time, Scrum and Kanban). One page for
 * everyone: with TIME_VIEW_ALL (Project Manager, Product Owner, Scrum Master) it opens on a total per person for the
 * period, and picking someone opens that person's entries; anyone else has "My time" only, with no selector (the
 * backend answers another person's id with 403). Entries are grouped by task (default) or by day, 50 per page; every
 * total comes from the backend and covers all pages, never the visible one. Only this project's time is shown.
 * Filters: period (default the last 14 days), the person, a task by key or title, the sprint (Scrum), the milestone.
 * Read-only, except the caller's own entries, which get the edit and delete of PMP-49.
 */
const TimeView = ({ workspace, project }) => {
  const { user } = useAuth();
  const viewAll = can(project, PERMISSIONS.TIME_VIEW_ALL);
  const scrum = project.template === "SCRUM";
  // own entries are only changeable while the project takes writes (time is read-only once it's completed or archived)
  const canChange =
      can(project, PERMISSIONS.LOG_TIME) &&
      !isWorkspaceArchived(workspace) &&
      !isProjectArchived(project) &&
      !isProjectCompleted(project);

  const [range, setRange] = useState(() => defaultTimeRange());
  const [taskText, setTaskText] = useState("");
  const [q, setQ] = useState(""); // the task search, once the user stops typing
  const [sprintId, setSprintId] = useState("");
  const [milestoneId, setMilestoneId] = useState("");
  const [selected, setSelected] = useState(null); // { id, name } of the person whose entries are open (managers)
  const [grouping, setGrouping] = useState("task"); // "task" | "day"

  useEffect(() => {
    const timer = setTimeout(() => setQ(taskText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [taskText]);

  const rangeError = validateTimeRange(range);
  const base = { from: range.from, to: range.to, q, sprintId, milestoneId };
  const listKey = JSON.stringify([base, selected?.id ?? null]);
  // the page belongs to one set of filters: any change goes back to the first page
  const [pageState, setPageState] = useState({ key: "", page: 0 });
  const page = pageState.key === listKey ? pageState.page : 0;
  const setPage = (value) => setPageState({ key: listKey, page: value });

  const options = useAsync((signal) => loadFilterOptions(project, signal), [project.id], { fallback: OPTIONS_ERROR });

  // the overview (managers): everyone's totals under the same filters, which also fills the person selector. One
  // entry is enough, only its totals are used. The person's own request would leave the others out of `byUser`
  const overviewState = useAsync(
      (signal) => getProjectTimeReport(project.id, timeReportParams({ ...base, page: 0, size: 1 }), signal),
      [project.id, "overview", base],
      { enabled: viewAll && !rangeError, fallback: "Couldn't load the time. Please try again.", messages: REPORT_MESSAGES },
  );
  // the person's entries: a manager's chosen person, or the caller's own (no userId: the backend means yourself)
  const detailState = useAsync(
      (signal) =>
          getProjectTimeReport(project.id, timeReportParams({ ...base, userId: selected?.id, page, size: TIME_REPORT_PAGE_SIZE }), signal),
      [project.id, "detail", base, selected?.id ?? null, page],
      {
        enabled: !rangeError && (!viewAll || Boolean(selected)),
        fallback: "Couldn't load the time. Please try again.",
        messages: REPORT_MESSAGES,
      },
  );
  const overview = useKeptData(overviewState, JSON.stringify(base));
  const detail = useKeptData(detailState, listKey);

  // deleted entries left this page empty: the last page that exists
  const past = lastPageIfPast(detailState.data, page);
  if (past !== null) setPage(past);

  // reports are not real-time: load again when the window gets the focus back, and after any change to time
  const reloadAll = () => {
    overviewState.reload();
    detailState.reload();
  };
  useReloadOnFocus(overviewState.reload, detailState.reload);
  useAnyTimeLogged(reloadAll);

  const own = useOwnEntryActions(reloadAll);
  const ownActions = canChange ? { onEdit: own.edit, onDelete: own.remove } : null;

  const filtering = hasTimeFilters({ q, sprintId, milestoneId });
  const clearFilters = () => {
    setTaskText("");
    setQ("");
    setSprintId("");
    setMilestoneId("");
  };

  const people = userOptions(overview?.byUser, selected);
  const overviewing = viewAll && !selected;
  const state = overviewing ? overviewState : detailState;
  const report = overviewing ? overview : detail;
  const loading = state.loading && Boolean(report);

  const renderBody = () => {
    if (rangeError) return <Typography color="text.secondary">Choose a valid period to see the time.</Typography>;
    if (!report) return <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={4} />;

    if (isEmptyReport(report)) {
      return (
          <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, textAlign: "center", p: 4 }}>
            <Typography color="text.secondary">{EMPTY_TEXT}</Typography>
            {filtering && (
                <Button onClick={clearFilters} sx={{ mt: 1.5 }}>
                  Clear filters
                </Button>
            )}
          </Paper>
      );
    }

    // managers, nobody chosen yet: a total per person
    if (overviewing) {
      return (
          <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2, overflow: "hidden", ...reveal(0) }}>
            <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, px: 2, py: 1.5 }}>
              <Typography variant="h6" component="h3" sx={{ flexGrow: 1 }}>
                Time per person
              </Typography>
              <Typography>{formatMinutes(report.totalMinutes)}</Typography>
            </Box>
            {report.byUser.map(({ user: person, totalMinutes }) => (
                <PersonRow
                    key={person.id}
                    user={person}
                    totalMinutes={totalMinutes}
                    onPick={() => setSelected({ id: person.id, name: person.name })}
                />
            ))}
          </Paper>
      );
    }

    // one person's entries
    const { content, totalElements, totalPages, size } = report.entries;
    const byTask = grouping === "task";
    const groups = groupTimeEntries(report, grouping);
    const name = viewAll ? selected.name : "My time";

    return (
        <Stack spacing={2} sx={{ ...reveal(0), opacity: loading ? 0.6 : 1 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="h6" component="h3" sx={{ overflowWrap: "anywhere" }}>
                {name}
              </Typography>
              <Typography color="text.secondary">
                <Box component="span" sx={{ color: "text.primary" }}>
                  {formatMinutes(report.totalMinutes)}
                </Box>{" "}
                in {formatDate(report.from ?? range.from)} – {formatDate(report.to ?? range.to)} · {entryCountLabel(totalElements)}
              </Typography>
            </Box>
            <ToggleButtonGroup
                exclusive
                size="small"
                value={grouping}
                onChange={(_, value) => value && setGrouping(value)}
                aria-label="Group entries"
                sx={{ bgcolor: "background.paper" }}
            >
              <ToggleButton value="task" sx={{ textTransform: "none", px: 1.75 }}>
                By task
              </ToggleButton>
              <ToggleButton value="day" sx={{ textTransform: "none", px: 1.75 }}>
                By day
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {totalPages > 1 && (
              <Typography variant="body2" color="text.secondary">
                Entries load {TIME_REPORT_PAGE_SIZE} at a time, newest day first. A {byTask ? "task" : "day"} can continue on
                another page; its total counts every page.
              </Typography>
          )}

          {groups.map((group) => (
              <TimeGroup
                  key={group.key}
                  group={group}
                  byTask={byTask}
                  workspace={workspace}
                  project={project}
                  ownActions={ownActions}
                  userId={user?.id}
              />
          ))}

          <Paper variant="outlined" elevation={0} sx={{ borderRadius: 2 }}>
            <Pager
                page={page}
                size={size}
                total={totalElements}
                totalPages={totalPages}
                shown={content.length}
                noun="entry"
                nounPlural="entries"
                onPageChange={setPage}
            />
          </Paper>
        </Stack>
    );
  };

  return (
      <Stack spacing={2}>
        <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "flex-start" }}>
          {viewAll && (
              <TextField
                  select
                  size="small"
                  label="Person"
                  value={selected?.id ?? ""}
                  onChange={(e) => setSelected(people.find((person) => person.id === e.target.value) ?? null)}
                  sx={FIELD_SX}
              >
                <MenuItem value="">Everyone</MenuItem>
                {people.map((person) => (
                    <MenuItem key={person.id} value={person.id}>
                      {person.name}
                    </MenuItem>
                ))}
              </TextField>
          )}
          <TextField
              type="date"
              size="small"
              label="From"
              value={range.from}
              onChange={(e) => setRange((prev) => ({ ...prev, from: e.target.value }))}
              error={Boolean(rangeError)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={FIELD_SX}
          />
          <TextField
              type="date"
              size="small"
              label="To"
              value={range.to}
              onChange={(e) => setRange((prev) => ({ ...prev, to: e.target.value }))}
              error={Boolean(rangeError)}
              helperText={rangeError}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={FIELD_SX}
          />
          <SearchField value={taskText} onChange={setTaskText} placeholder="Search tasks by key or title" sx={{ width: { xs: "100%", sm: 260 } }} />
          {scrum && (
              <FilterSelect
                  label="Sprint"
                  value={sprintId}
                  onChange={setSprintId}
                  allLabel="All sprints"
                  options={(options.data?.sprints ?? []).map((sprint) => ({
                    value: String(sprint.id),
                    label: sprint.status === "CANCELLED" ? `${sprint.name} (Cancelled)` : sprint.name,
                  }))}
              />
          )}
          <FilterSelect
              label="Milestone"
              value={milestoneId}
              onChange={setMilestoneId}
              allLabel="All milestones"
              options={(options.data?.milestones ?? []).map((milestone) => ({ value: String(milestone.id), label: milestone.name }))}
          />
          {viewAll && selected && (
              <Button variant="outlined" color="inherit" onClick={() => setSelected(null)} sx={{ height: 40 }}>
                Everyone
              </Button>
          )}
          {/* everything the screen is filtered by, without its paging: the file has every matching entry. Without
              TIME_VIEW_ALL the backend sends only the caller's own entries, whatever is asked */}
          <ExportButton
              onExport={(format) =>
                exportProjectReport(project, "time", format, {
                  ...withoutPaging(timeReportParams({ ...base, userId: selected?.id })),
                  groupBy: grouping,
                })
              }
              disabled={Boolean(rangeError)}
              sx={{ ml: "auto", height: 40 }}
          />
        </Stack>

        {options.error && (
            <Alert
                severity="error"
                action={
                  <Button color="inherit" size="small" onClick={options.reload}>
                    Try again
                  </Button>
                }
            >
              {OPTIONS_ERROR}
            </Alert>
        )}

        {renderBody()}
        {own.dialogs}
      </Stack>
  );
};

export default TimeView;