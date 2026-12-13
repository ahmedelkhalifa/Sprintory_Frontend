import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import UserAvatar from "../general/UserAvatar";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import {
  isCurrentBucket,
  isWeekend,
  isWorkloadAlert,
  openTasksText,
  personPeak,
  runTooltipLines,
  workloadColumnLabel,
  workloadLevel,
  workloadRuns,
} from "../../utils/workload";

// the name column's width and the narrowest a day / week column may get (the table scrolls sideways below that)
const NAME_WIDTH = 240;
const MIN_COLUMN = { day: 76, week: 104 };

// read only by screen readers: the level in words next to its color and icon
const HIDDEN_SX = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

// the name column stays put while the weeks or days scroll sideways (above the bars, which are positioned)
const STICKY_SX = {
  position: "sticky",
  left: 0,
  zIndex: 2,
  bgcolor: "background.paper",
  borderRight: 1,
  borderRightColor: "divider",
};

// a theme color from its path, e.g. "error.main" -> theme.palette.error.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

const avatarUser = (person) => ({ userId: person.userId, firstName: person.name, lastName: "" });

// today's column is light blue, weekend days light grey
const columnShade = (bucket, { today, granularity }) => {
  if (isCurrentBucket(bucket, today)) return "navActive.background";
  if (granularity === "day" && isWeekend(bucket.start)) return "background.default";
  return undefined;
};

// a thin bar under a number: its share of 100% in the level's color
const MiniBar = ({ total, color }) => (
  <Box aria-hidden sx={{ width: "100%", height: 4, mt: 0.75, borderRadius: 999, bgcolor: "action.hover", overflow: "hidden" }}>
    <Box sx={{ width: `${Math.min(total, 100)}%`, height: "100%", bgcolor: color }} />
  </Box>
);

// one bucket on its own: the number (with an icon when near full or over) and a bar under it; nothing at 0%
const SingleValue = ({ bucket }) => {
  const level = workloadLevel(bucket.level);
  if (bucket.level === "NOT_ALLOCATED") {
    return (
      <Box component="span" sx={HIDDEN_SX}>
        Not allocated
      </Box>
    );
  }
  const alert = isWorkloadAlert(bucket.level);
  return (
    <Box sx={{ px: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <Box
        component="span"
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.25, fontWeight: alert ? 700 : 500, color: level.tone, fontVariantNumeric: "tabular-nums" }}
      >
        <WorkloadLevelIcon level={bucket.level} />
        {bucket.total}%
        {level.label && <Box component="span" sx={HIDDEN_SX}>{`, ${level.label}`}</Box>}
      </Box>
      <MiniBar total={bucket.total} color={level.bar} />
    </Box>
  );
};

// days (or weeks) in a row with the very same near-full or overallocated numbers: one tinted bar across their columns,
// drawn from the first cell (its width is `count` cells; every day column is equally wide). `ref` and the rest come
// from the Tooltip around it
const RunBar = ({ run, ref, ...tooltipProps }) => {
  const level = workloadLevel(run.bucket.level);
  return (
    <Box
      ref={ref}
      {...tooltipProps}
      sx={(theme) => ({
        position: "absolute",
        top: "50%",
        left: 4,
        transform: "translateY(-50%)",
        width: `calc(${run.count * 100}% - 8px)`,
        height: 36,
        display: "flex",
        alignItems: "center",
        gap: 0.75,
        px: 1.25,
        borderRadius: 1.5,
        overflow: "hidden",
        whiteSpace: "nowrap",
        color: level.tone,
        bgcolor: alpha(paletteColor(theme, level.bar), 0.1),
        borderBottom: 3,
        borderBottomColor: level.bar,
      })}
    >
      <WorkloadLevelIcon level={run.bucket.level} size={16} />
      <Box component="span" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {run.bucket.total}%
      </Box>
      <Box component="span" sx={{ fontWeight: 500 }}>
        {level.label}
      </Box>
    </Box>
  );
};

// the cell a run starts in, with its tooltip (the period, the level and the split)
const RunCell = ({ run, granularity, shade }) => {
  const merged = run.count > 1;
  const lines = runTooltipLines(run, granularity);
  return (
    <TableCell align="center" sx={{ position: "relative", p: 0, height: 60, bgcolor: shade }}>
      {run.bucket.level === "NOT_ALLOCATED" ? (
        <SingleValue bucket={run.bucket} />
      ) : (
        <Tooltip
          title={lines.map((line) => (
            <Box key={line}>{line}</Box>
          ))}
        >
          {merged ? <RunBar run={run} /> : <Box sx={{ display: "block" }}><SingleValue bucket={run.bucket} /></Box>}
        </Tooltip>
      )}
    </TableCell>
  );
};

// A column's heading: the day (or the week's first day) over the weekday ("to 24 Jan" for a week); today's or this
// week's gets a blue "Today" / "This week" pill instead
const ColumnHeading = ({ bucket, granularity, current, shade }) => {
  const { title, subtitle } = workloadColumnLabel(bucket, granularity);
  return (
    <TableCell align="center" scope="col" sx={{ px: 0.5, py: 1.25, bgcolor: shade, verticalAlign: "top" }}>
      <Typography variant="subtitle1" component="div" sx={{ whiteSpace: "nowrap", color: current ? "navActive.text" : "text.primary" }}>
        {title}
      </Typography>
      {current ? (
        <Box
          component="span"
          sx={{
            display: "inline-block",
            mt: 0.25,
            px: 1,
            borderRadius: 999,
            typography: "caption",
            fontWeight: 600,
            bgcolor: "primary.main",
            color: "primary.contrastText",
          }}
        >
          {granularity === "day" ? "Today" : "This week"}
        </Box>
      ) : (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ whiteSpace: "nowrap" }}>
          {subtitle}
        </Typography>
      )}
    </TableCell>
  );
};

// the name column: avatar, name (a link for rebalancing), then "● Peak 90%" in the peak's color and the open tasks
const PersonHeading = ({ person, personPath, linkState }) => {
  const peak = personPeak(person.buckets);
  const level = workloadLevel(peak?.level);
  const allocated = peak && peak.total > 0;
  return (
    <TableCell component="th" scope="row" sx={{ ...STICKY_SX, py: 1.25 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
        <UserAvatar user={avatarUser(person)} size={36} />
        <Box sx={{ minWidth: 0 }}>
          {personPath ? (
            <Link
              component={RouterLink}
              to={personPath(person.userId)}
              state={linkState}
              underline="hover"
              sx={{ fontWeight: 600, display: "block" }}
              noWrap
            >
              {person.name}
            </Link>
          ) : (
            <Typography sx={{ fontWeight: 600 }} noWrap>
              {person.name}
            </Typography>
          )}
          <Typography variant="body2" noWrap component="p" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            {allocated ? (
              <>
                <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: level.bar, flexShrink: 0 }} />
                <Box component="span" sx={{ color: isWorkloadAlert(peak.level) ? level.tone : "text.secondary", fontWeight: 500 }}>
                  Peak {peak.total}%
                </Box>
              </>
            ) : (
              <Box component="span" sx={{ color: "text.secondary" }}>
                No allocations
              </Box>
            )}
            <Box component="span" sx={{ color: "text.secondary" }}>
              · {openTasksText(person.openTasks)}
            </Box>
          </Typography>
        </Box>
      </Box>
    </TableCell>
  );
};

// The Workload table (PMP-53 §4): one component for Weekly and Daily. A row per person the caller may see (the
// backend's order: the most loaded first), a fixed name column with the peak and the open tasks, one column per day
// or week (today's blue, weekends grey). Every number and level comes from the server; nothing is added up here.
// `personPath(userId)`, when given, makes the name a link (to the person's allocations, for rebalancing).
const WorkloadTable = ({ data, personPath, linkState }) => {
  const { people, granularity, today } = data;
  // every person has the same complete list of buckets, so the first one's give the columns
  const columns = people[0]?.buckets ?? [];
  const shadeOf = (bucket) => columnShade(bucket, { today, granularity });

  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table
        size="small"
        aria-label={data.scope === "OWN" ? "My workload" : "Workload per person"}
        // equal day columns, so a bar across several of them can be sized from the first
        sx={{ tableLayout: "fixed", minWidth: NAME_WIDTH + columns.length * (MIN_COLUMN[granularity] ?? MIN_COLUMN.week) }}
      >
        <colgroup>
          <col style={{ width: NAME_WIDTH }} />
          {columns.map((bucket) => (
            <col key={bucket.start} />
          ))}
        </colgroup>
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ ...STICKY_SX, zIndex: 3, color: "text.secondary", verticalAlign: "top", py: 1.25 }}>
              Person
            </TableCell>
            {columns.map((bucket) => (
              <ColumnHeading
                key={bucket.start}
                bucket={bucket}
                granularity={granularity}
                current={isCurrentBucket(bucket, today)}
                shade={shadeOf(bucket)}
              />
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {people.map((person) => {
            const empty = person.buckets.every((bucket) => bucket.total === 0);
            const runs = workloadRuns(person.buckets);
            const runAt = new Map(runs.map((run) => [run.index, run]));
            return (
              <TableRow key={person.userId} sx={{ "&:last-child > *": { borderBottom: 0 } }}>
                <PersonHeading person={person} personPath={personPath} linkState={linkState} />
                {person.buckets.map((bucket, index) => {
                  const shade = shadeOf(bucket);
                  // a row with nothing in the whole period: one quiet line across it
                  if (empty) {
                    return (
                      <TableCell key={bucket.start} sx={{ position: "relative", p: 0, height: 60, bgcolor: shade }}>
                        {index === 0 && (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ position: "absolute", top: "50%", left: 16, transform: "translateY(-50%)", whiteSpace: "nowrap" }}
                          >
                            Not allocated in this period
                          </Typography>
                        )}
                      </TableCell>
                    );
                  }
                  const run = runAt.get(index);
                  // covered by the bar of a run that started in an earlier column
                  if (!run) return <TableCell key={bucket.start} sx={{ p: 0, height: 60, bgcolor: shade }} />;
                  return <RunCell key={bucket.start} run={run} granularity={granularity} shade={shade} />;
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default WorkloadTable;
