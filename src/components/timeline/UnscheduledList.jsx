import { Box, Button, Typography } from "@mui/material";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import StageIcon from "./StageIcon";
import ToolbarList from "../general/ToolbarList";
import { taskPath } from "../../utils/task";
import { NEW_TAB, TOOLBAR_ROW_SX } from "./timelineLayout";

/**
 * The project's tasks without dates (PMP-48 AC 7, 9; backend schedule-docs §2), which the chart can't draw, behind a
 * "4 unscheduled" button on the toolbar: the shown sprint's, or the whole project's, whatever the filters. Each has the backend's
 * hint about its links ("blocked by PMP-11, set dates to see it on the chart") and opens its task page in a new tab,
 * "Set dates" for people who may change them (`canEditDates`), "Open" for everyone else (a Viewer, a read-only
 * project).
 */
const UnscheduledList = ({ workspace, project, tasks, columns, canEditDates }) => {
  if (tasks.length === 0) return null;

  return (
    <ToolbarList
      icon={<EventBusyOutlinedIcon sx={{ color: "text.secondary" }} />}
      label={`${tasks.length} unscheduled`}
      hint="No start and due dates yet, so they aren't on the chart."
      width={480}
    >
      {() =>
        tasks.map((task) => (
          <Box component="li" key={task.id} sx={TOOLBAR_ROW_SX}>
            <StageIcon task={task} columns={columns} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap title={task.title}>
                <Box component="span" sx={{ mr: 1, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
                  {task.key}
                </Box>
                {task.title}
              </Typography>
              {task.hint && (
                <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                  {task.hint}
                </Typography>
              )}
            </Box>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              href={taskPath(workspace, project, task.id)}
              {...NEW_TAB}
              endIcon={<OpenInNewIcon />}
              aria-label={`${canEditDates ? "Set dates for" : "Open"} ${task.key} in a new tab`}
              sx={{ flexShrink: 0 }}
            >
              {canEditDates ? "Set dates" : "Open"}
            </Button>
          </Box>
        ))
      }
    </ToolbarList>
  );
};

export default UnscheduledList;
