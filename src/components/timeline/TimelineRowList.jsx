import { memo } from "react";
import { Box, Link, Typography } from "@mui/material";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import AssigneeFace from "../tasks/AssigneeFace";
import { reportAssignees } from "../../utils/task";
import StageIcon from "./StageIcon";
import { NEW_TAB, ROW_HEIGHT } from "./timelineLayout";

const ROW_SX = {
  // above the hover band behind the rows
  position: "relative",
  boxSizing: "border-box",
  height: ROW_HEIGHT,
  display: "flex",
  alignItems: "center",
  gap: 1,
  px: 1.5,
  borderBottom: 1,
  borderColor: "divider",
};
const KEY_SX = { flexShrink: 0, minWidth: 36, color: "text.secondary", fontVariantNumeric: "tabular-nums" };
const TITLE_SX = { flex: 1, minWidth: 0, color: "text.primary" };
const DONE_TITLE_SX = { ...TITLE_SX, color: "text.secondary" };
const WARNING_SX = { display: "inline-flex", flexShrink: 0, color: "error.main" };

// The list on the chart's left: the status circle, the key, the title (opens the task in a new tab; gray once done),
// a warning for a conflict and the assignee. Phones (`narrow`) keep the circle, the title and the warning
const TimelineRowList = memo(({ rows, people, columns, hrefFor, narrow }) =>
  rows.map(({ task, conflicts }) => {
    const assignees = Array.isArray(task.assignees) ? reportAssignees(task).map((p) => people.get(p.userId) ?? p)
      : task.assigneeId == null ? [] : [people.get(task.assigneeId) ?? { userId: task.assigneeId, firstName: task.assignee }];
    return (
      <Box key={task.id} sx={ROW_SX}>
        <StageIcon task={task} columns={columns} />
        {!narrow && (
          <Typography variant="caption" sx={KEY_SX}>
            {task.key}
          </Typography>
        )}
        <Link
          href={hrefFor(task.id)}
          {...NEW_TAB}
          variant="body2"
          noWrap
          title={task.title}
          sx={task.statusCategory === "DONE" ? DONE_TITLE_SX : TITLE_SX}
        >
          {task.title}
        </Link>
        {/* a plain title, not a Tooltip: a project full of conflicts would mount hundreds of them */}
        {conflicts.length > 0 && (
          <Box component="span" role="img" aria-label={conflicts.join(". ")} title={conflicts.join(" · ")} sx={WARNING_SX}>
            <WarningAmberRoundedIcon sx={{ fontSize: 16 }} />
          </Box>
        )}
        {/* the place stays when nobody has the task, so the warnings line up */}
        {!narrow && (assignees.length ? <AssigneeFace assignees={assignees} max={2} /> : <Box sx={{ width: 24, flexShrink: 0 }} />)}
      </Box>
    );
  }),
);

export default TimelineRowList;
