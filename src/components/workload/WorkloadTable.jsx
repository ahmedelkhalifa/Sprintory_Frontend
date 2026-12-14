import { useCallback } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import UserAvatar from "../general/UserAvatar";
import { loadTint } from "./loadTint";
import {
  isCurrentBucket,
  isWeekend,
  isWorkloadEmpty,
  nothingPlannedText,
  openTasksText,
  runTooltipLines,
  startsWeek,
  workloadColumnLabel,
  workloadLevel,
  workloadRuns,
  workloadShare,
} from "../../utils/workload";

// the name column, narrower on a phone, as a CSS variable: the grid lines and what stays in view need it too
const NAME_WIDTH = { xs: "136px", sm: "240px" };
// the narrowest a day / week column may get (the table scrolls sideways below that); 28 days fit a laptop's screen, the
// sidebar open too
const MIN_COLUMN = { day: 35, week: 104 };
const ROW_HEIGHT = 52;

// read only by screen readers
const HIDDEN_SX = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

// the name column stays put while the weeks or days scroll sideways
const STICKY_SX = {
  position: "sticky",
  left: 0,
  zIndex: 2,
  bgcolor: "background.paper",
  borderRight: 1,
  borderRightColor: "divider",
};

// what a wide cell starts with stays next to the name column while the rest scrolls sideways
const KEEP_IN_VIEW = { position: "sticky", left: "calc(var(--name-width) + 13px)" };

const avatarUser = (person) => ({ userId: person.userId, firstName: person.name, lastName: "" });

// The lines behind the bars: one per week (a column each in Weekly, on Mondays in Daily) and a faint tint on weekend
// days. A layer of its own, because a bar's cell covers several columns
const GridLines = ({ columns, granularity }) => (
  <Box
    aria-hidden
    sx={{
      position: "absolute",
      inset: 0,
      display: "grid",
      gridTemplateColumns: `var(--name-width) repeat(${columns.length}, minmax(0, 1fr))`,
    }}
  >
    <span />
    {columns.map((bucket, index) => (
      <Box
        key={bucket.start}
        sx={{
          borderLeft: index > 0 && (granularity === "week" || startsWeek(bucket.start)) ? 1 : 0,
          borderColor: "divider",
          bgcolor: granularity === "day" && isWeekend(bucket.start) ? "background.default" : undefined,
        }}
      />
    ))}
  </Box>
);

// A column's heading. Weekly: its dates on one line, "This week" in blue for the current one (its dates on hover).
// Daily: the weekday over the day, the month in its place on the first column and on the 1st; today's number sits on
// a blue circle, like on the Timeline
const ColumnHeading = ({ bucket, granularity, first, current }) => {
  const { title, weekday, month, full } = workloadColumnLabel(bucket, granularity);
  const base = { bgcolor: "background.paper", whiteSpace: "nowrap", height: 40, py: 0 };

  if (granularity === "day") {
    return (
      <TableCell scope="col" align="center" sx={{ ...base, px: 0 }}>
        <Box component="span" sx={HIDDEN_SX}>
          {current ? `Today, ${full}` : full}
        </Box>
        <Box aria-hidden sx={{ color: "text.secondary", fontSize: 11, lineHeight: "14px" }}>
          {first || title === "1" ? month : weekday}
        </Box>
        <Box
          aria-hidden
          sx={{
            width: 20,
            mx: "auto",
            borderRadius: "50%",
            fontSize: 12,
            lineHeight: "20px",
            fontWeight: current ? 600 : 500,
            fontVariantNumeric: "tabular-nums",
            color: current ? "primary.contrastText" : "text.primary",
            bgcolor: current ? "primary.main" : undefined,
          }}
        >
          {title}
        </Box>
      </TableCell>
    );
  }

  return (
    <TableCell scope="col" sx={{ ...base, pl: 1.5, pr: 0.5, typography: "caption", fontWeight: current ? 600 : 500 }}>
      {current ? (
        <Tooltip title={full} describeChild>
          <Box component="span" sx={{ color: "navActive.text" }}>
            This week
          </Box>
        </Tooltip>
      ) : (
        title
      )}
    </TableCell>
  );
};

// the name column: the face, the name (a link to the person's allocations, for rebalancing) and a line under it
// (`text`: the open tasks, or the history's numbers), with more on hover (`hint`). Someone who left is gray
const PersonHeading = ({ person, personPath, linkState, text, hint }) => (
  <TableCell component="th" scope="row" sx={{ ...STICKY_SX, py: { xs: 0.5, sm: 0 }, pl: { xs: 1.5, sm: 2 }, pr: 1 }}>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
      <Box sx={{ display: { xs: "none", sm: "block" } }}>
        <UserAvatar user={avatarUser(person)} size={28} />
      </Box>
      <Tooltip title={hint ?? ""} describeChild placement="bottom-start">
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75 }}>
            <Typography noWrap title={person.name} sx={{ fontWeight: 500, color: person.former ? "text.secondary" : undefined }}>
              {personPath ? (
                <Link component={RouterLink} to={personPath(person.userId)} state={linkState} underline="hover" color="inherit">
                  {person.name}
                </Link>
              ) : (
                person.name
              )}
            </Typography>
            {person.former && (
              <Typography variant="caption" component="span" sx={{ flexShrink: 0, color: "text.secondary" }}>
                (left)
              </Typography>
            )}
          </Box>
          {text && (
            // the narrow column of a phone has no room for it on one line
            <Typography variant="caption" component="p" noWrap sx={{ color: "text.secondary", whiteSpace: { xs: "normal", sm: "nowrap" } }}>
              {text}
            </Typography>
          )}
        </Box>
      </Tooltip>
    </Box>
  </TableCell>
);

// One bar: the weeks or days in a row with the very same numbers, in their level's color (blue, deeper the fuller the
// person is; amber from 81%, red over 100%). It says the total, and the split with the person's other projects when
// there's room for it; the tooltip has the dates, the level and the split. A one-day bar is only the number, smaller
const LoadBar = ({ run, granularity }) => {
  const { bucket } = run;
  const lines = runTooltipLines(run, granularity);
  const share = workloadShare(bucket);
  return (
    <Tooltip
      title={lines.map((line) => (
        <Box key={line}>{line}</Box>
      ))}
    >
      <Box sx={{ position: "relative", mx: "3px", containerType: "inline-size" }}>
        {/* what a screen reader hears instead of the colors and the column the bar starts in */}
        <Box component="span" sx={HIDDEN_SX}>
          {lines.join(", ")}
        </Box>
        <Box
          aria-hidden
          sx={(theme) => ({
            height: 28,
            px: 1.25,
            borderRadius: 1.5,
            // clip, not hidden: hidden would keep the number from staying in view
            overflow: "clip",
            whiteSpace: "nowrap",
            lineHeight: "28px",
            // opaque, so the grid lines don't show through
            bgcolor: "background.paper",
            backgroundImage: `linear-gradient(${loadTint(theme, bucket)}, ${loadTint(theme, bucket)})`,
            "@container (max-width: 56px)": { px: 0, textAlign: "center", fontSize: 12 },
            "@container (max-width: 32px)": { px: 0, textAlign: "center", fontSize: 11 },
          })}
        >
          <Box component="span" sx={KEEP_IN_VIEW}>
            <Box
              component="span"
              sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", color: workloadLevel(bucket.level).tone }}
            >
              {bucket.total}%
            </Box>
            {share && (
              <Box
                component="span"
                sx={{ ml: 1, typography: "caption", color: "text.secondary", display: "none", "@container (min-width: 210px)": { display: "inline" } }}
              >
                {share}
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </Tooltip>
  );
};

// a person with nothing in the whole period: one quiet line (no grid behind it), with the way to plan something for
// those who may
const NothingPlanned = ({ person, text, count, personPath, linkState }) => (
  <TableCell colSpan={count} sx={{ py: 0, px: 1.5, bgcolor: "background.paper" }}>
    <Typography
      variant="body2"
      sx={{
        ...KEEP_IN_VIEW,
        width: "fit-content",
        // never wider than what's visible beside the names
        maxWidth: "calc(100cqw - var(--name-width) - 24px)",
        color: "text.secondary",
      }}
    >
      {text}
      {personPath && (
        <Link
          component={RouterLink}
          to={personPath(person.userId)}
          state={linkState}
          underline="hover"
          aria-label={`Allocate ${person.name}`}
          sx={{ ml: 1, fontWeight: 500 }}
        >
          Allocate
        </Link>
      )}
    </Typography>
  </TableCell>
);

// The Workload table (PMP-53 §4): one component for Weekly and Daily. A row per person the caller may see (the
// backend's order: the most loaded first), a fixed name column, one column per week or day, and the person's load as
// bars across them (workloadRuns). Every number and level comes from the server; nothing is added up here.
// `personPath(userId)`, when given, makes the name a link (to the person's allocations, for rebalancing).
// `maxHeight` lets a long team scroll under the headings.
// The Workload history report shows its past weeks here too (historyTable): `label` names the table, `personText` /
// `personHint` give the line under a name and its tooltip, `emptyText` the row of someone without a bar, and with
// `latestFirst` a table wider than the screen opens scrolled to its last column.
const WorkloadTable = ({
  data,
  personPath,
  linkState,
  maxHeight,
  label = data.scope === "OWN" ? "My workload" : "Workload per person",
  personText = (person) => openTasksText(person.openTasks),
  personHint,
  emptyText,
  latestFirst = false,
}) => {
  const openAtEnd = useCallback((node) => {
    if (node) node.scrollLeft = node.scrollWidth;
  }, []);
  const { people, granularity, today } = data;
  // every person has the same complete list of buckets, so the first one's give the columns
  const columns = people[0]?.buckets ?? [];

  return (
    <TableContainer ref={latestFirst ? openAtEnd : undefined} sx={{ maxHeight, containerType: "inline-size", "--name-width": NAME_WIDTH, scrollbarWidth: "thin" }}>
      <Box
        sx={{
          position: "relative",
          minWidth: `calc(var(--name-width) + ${columns.length * (MIN_COLUMN[granularity] ?? MIN_COLUMN.week)}px)`,
        }}
      >
        <GridLines columns={columns} granularity={granularity} />
        <Table
          size="small"
          stickyHeader
          aria-label={label}
          // equal columns, so the bars line up with the grid lines behind them
          sx={{ position: "relative", tableLayout: "fixed" }}
        >
          <colgroup>
            <Box component="col" sx={{ width: "var(--name-width)" }} />
            {columns.map((bucket) => (
              <col key={bucket.start} />
            ))}
          </colgroup>
          <TableHead>
            <TableRow>
              <TableCell
                scope="col"
                sx={{ ...STICKY_SX, zIndex: 3, py: 0, pl: { xs: 1.5, sm: 2 }, typography: "caption", color: "text.secondary" }}
              >
                Person
              </TableCell>
              {columns.map((bucket, index) => (
                <ColumnHeading
                  key={bucket.start}
                  bucket={bucket}
                  granularity={granularity}
                  first={index === 0}
                  current={isCurrentBucket(bucket, today)}
                />
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {people.map((person) => (
              <TableRow key={person.userId} sx={{ height: ROW_HEIGHT, "&:last-child > *": { borderBottom: 0 } }}>
                <PersonHeading
                  person={person}
                  personPath={personPath}
                  linkState={linkState}
                  text={personText(person)}
                  hint={personHint?.(person)}
                />
                {isWorkloadEmpty(person) ? (
                  <NothingPlanned
                    person={person}
                    text={emptyText ?? nothingPlannedText(granularity, columns.length)}
                    count={columns.length}
                    personPath={personPath}
                    linkState={linkState}
                  />
                ) : (
                  workloadRuns(person.buckets).map((run) => (
                    <TableCell key={run.start} colSpan={run.count} sx={{ position: "relative", p: 0 }}>
                      {run.bucket.total > 0 ? (
                        <LoadBar run={run} granularity={granularity} />
                      ) : (
                        <Box component="span" sx={HIDDEN_SX}>
                          {runTooltipLines(run, granularity).join(", ")}
                        </Box>
                      )}
                    </TableCell>
                  ))
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </TableContainer>
  );
};

export default WorkloadTable;
