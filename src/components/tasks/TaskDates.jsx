import { Box, Typography } from "@mui/material";
import { fromNow } from "../../utils/format";

// one line, "Created 2 months ago"; the exact time on hover
const DateLine = ({ label, date }) => (
  <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
    {label}{" "}
    <Box component="time" dateTime={date} title={new Date(date).toLocaleString()}>
      {fromNow(date)}
    </Box>
  </Typography>
);

// "Created … / Updated …" under a task's details, like Jira's
const TaskDates = ({ task }) => (
  <Box sx={{ mt: 2, px: 0.5, display: "flex", flexDirection: "column", gap: 0.25 }}>
    <DateLine label="Created" date={task.createdAt} />
    <DateLine label="Updated" date={task.updatedAt} />
  </Box>
);

export default TaskDates;
