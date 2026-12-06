import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import UserAvatar from "../general/UserAvatar";
import WorkloadLevelIcon from "./WorkloadLevelIcon";
import {
  bucketTooltipLines,
  isCurrentBucket,
  isWorkloadAlert,
  openTasksText,
  workloadColumnLabel,
  workloadLevel,
} from "../../utils/workload";

// read only by screen readers: the level in words next to its color and icon
const HIDDEN_SX = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

// the name column stays put while the weeks or days scroll sideways
const STICKY_SX = {
  position: "sticky",
  left: 0,
  zIndex: 1,
  bgcolor: "background.paper",
  borderRight: 1,
  borderRightColor: "divider",
  minWidth: { xs: 160, sm: 220 },
  maxWidth: 260,
};

// a theme color from its path, e.g. "error.main" -> theme.palette.error.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

const avatarUser = (person) => ({ userId: person.userId, firstName: person.name, lastName: "" });

// One cell: the total in percent. Near full (81–100%) and overallocated (>100%) also get a tinted lozenge, an icon
// and their level in words; the tooltip has the period, the split and, for a week, its highest day.
// a screen reader gets the person and the period from the row and column headings
const WorkloadCell = ({ bucket, granularity, current }) => {
  const level = workloadLevel(bucket.level);
  const alert = isWorkloadAlert(bucket.level);
  const lines = bucketTooltipLines(bucket, granularity);

  return (
    <TableCell align="center" sx={{ px: 0.5, ...(current && { bgcolor: "action.hover" }) }}>
      <Tooltip
        title={lines.map((line) => (
          <Box key={line}>{line}</Box>
        ))}
      >
        <Box
          sx={(theme) => ({
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            gap: 0.25,
            px: 0.75,
            py: 0.25,
            borderRadius: 1,
            fontSize: 13,
            fontVariantNumeric: "tabular-nums",
            fontWeight: alert ? 700 : 500,
            color: level.tone,
            ...(alert && { bgcolor: alpha(paletteColor(theme, level.tone), 0.12) }),
          })}
        >
          <WorkloadLevelIcon level={bucket.level} />
          {bucket.total}%
          {level.label && <Box component="span" sx={HIDDEN_SX}>{`, ${level.label}`}</Box>}
        </Box>
      </Tooltip>
    </TableCell>
  );
};

// A column's heading: the week's first day (or the day) and, for the current one, "This week" / "Today"
const ColumnHeading = ({ bucket, granularity, current }) => {
  const { title, subtitle } = workloadColumnLabel(bucket, granularity);
  return (
    <TableCell
      align="center"
      scope="col"
      sx={{ px: 0.5, minWidth: granularity === "day" ? 56 : 84, ...(current && { bgcolor: "action.hover" }) }}
    >
      <Typography variant="body2" sx={{ fontWeight: current ? 700 : 600, whiteSpace: "nowrap" }}>
        {title}
      </Typography>
      <Typography variant="caption" color={current ? "text.primary" : "text.secondary"} sx={{ whiteSpace: "nowrap" }}>
        {current ? (granularity === "day" ? "Today" : "This week") : subtitle}
      </Typography>
    </TableCell>
  );
};

// The Workload table (PMP-53 §4): one component for Weekly and Daily. A row per person the caller may see (the
// backend's order: the most loaded first), a fixed name column with the current open tasks, one cell per week or
// day. Every number and level comes from the server; nothing is added up here. `personPath(userId)`, when given,
// makes the name a link (to the person's allocations, for rebalancing) carrying `linkState`.
const WorkloadTable = ({ data, personPath, linkState }) => {
  const { people, granularity, today } = data;
  // every person has the same complete list of buckets, so the first one's give the columns
  const columns = people[0]?.buckets ?? [];

  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" aria-label={data.scope === "OWN" ? "My workload" : "Workload per person"}>
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ ...STICKY_SX, zIndex: 2 }}>
              Person
            </TableCell>
            {columns.map((bucket) => (
              <ColumnHeading
                key={bucket.start}
                bucket={bucket}
                granularity={granularity}
                current={isCurrentBucket(bucket, today)}
              />
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.userId} hover>
              <TableCell component="th" scope="row" sx={STICKY_SX}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
                  <UserAvatar user={avatarUser(person)} size={28} />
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
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        {person.name}
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary" noWrap component="p">
                      {openTasksText(person.openTasks)}
                    </Typography>
                  </Box>
                </Box>
              </TableCell>
              {person.buckets.map((bucket) => (
                <WorkloadCell
                  key={bucket.start}
                  bucket={bucket}
                  granularity={granularity}
                  current={isCurrentBucket(bucket, today)}
                />
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default WorkloadTable;
