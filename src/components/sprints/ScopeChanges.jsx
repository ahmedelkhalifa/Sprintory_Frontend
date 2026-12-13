import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Avatar, Box, Button, Link, Skeleton, Typography } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import UserAvatar from "../general/UserAvatar";
import { listScopeChanges } from "../../api/sprintsApi";
import { useAsync } from "../../hooks/useAsync";
import { useSubmit } from "../../hooks/useSubmit";
import { TASK_ERROR_MESSAGES } from "../../constants/tasks";
import { formatDate } from "../../utils/format";
import { memberLabel } from "../../utils/people";
import { taskPath } from "../../utils/task";
import { LOADING_DELAY_SX } from "../../theme/motion";

const PAGE_SIZE = 10;
const SHOWN = 3; // about as tall as the sprint beside it; the rest on request

// one change: the task (a link, with its title when we know it), then who added it or took it out, and when
const ChangeRow = ({ change, actor, task, to }) => (
  <Box component="li" sx={{ display: "flex", gap: 1.25 }}>
    {actor ? (
      <UserAvatar user={actor} size={24} />
    ) : (
      <Avatar sx={{ width: 24, height: 24, bgcolor: "action.selected", color: "text.secondary" }}>
        <PersonOutlineIcon sx={{ fontSize: 14 }} />
      </Avatar>
    )}
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography variant="body2" noWrap>
        <Link component={RouterLink} to={to} sx={{ fontWeight: 500 }}>
          {change.taskKey}
        </Link>{" "}
        {task?.title}
      </Typography>
      <Typography variant="caption" sx={{ display: "block", mt: 0.25, color: "text.secondary", overflowWrap: "anywhere" }}>
        {change.action === "ADDED" ? "Added" : "Taken out"} by {actor ? memberLabel(actor) : "a former member"} ·{" "}
        {formatDate(change.changedAt)}
      </Typography>
    </Box>
  </Box>
);

// Tasks added to or taken out of the active sprint after it started (backend sprints-docs §4), newest first: the last
// SHOWN, then all of them on request, PAGE_SIZE at a time. A part of the active sprint's card. The backend sends only
// the actor's id, so `members` give the names and `tasks` the titles.
const ScopeChanges = ({ workspace, project, sprintId, members, tasks }) => {
  const first = useAsync((signal) => listScopeChanges(sprintId, { page: 0, size: PAGE_SIZE }, signal), [sprintId], {
    fallback: "Couldn't load the scope changes.",
    messages: TASK_ERROR_MESSAGES,
  });
  const [more, setMore] = useState([]); // the pages after the first, in order
  const [expanded, setExpanded] = useState(false);
  const loadMore = useSubmit(TASK_ERROR_MESSAGES);

  const pages = first.data ? [first.data, ...more] : [];
  const changes = pages.flatMap((page) => page.content);
  const last = pages.at(-1);
  const hasMore = last ? last.page + 1 < last.totalPages : false;
  const people = new Map(members.map((member) => [member.userId, member]));
  const byId = new Map(tasks.map((task) => [task.id, task]));

  const handleMore = async () => {
    const { ok, result } = await loadMore.run(() => listScopeChanges(sprintId, { page: last.page + 1, size: PAGE_SIZE }));
    if (ok) setMore((prev) => [...prev, result]);
  };

  let body;
  if (first.error) {
    body = (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={first.reload}>
            Try again
          </Button>
        }
      >
        {first.error}
      </Alert>
    );
  } else if (!first.data) {
    body = <Skeleton variant="rounded" height={40} sx={LOADING_DELAY_SX} />;
  } else if (changes.length === 0) {
    body = (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        Nothing was added or taken out.
      </Typography>
    );
  } else {
    body = (
      <>
        <Box
          component="ul"
          sx={{
            m: 0,
            p: 0,
            listStyle: "none",
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            gap: 1.75,
            // all of them scroll in the space of three and a half, so a long history doesn't stretch the card
            ...(expanded && { maxHeight: 172, overflowY: "auto", overscrollBehavior: "contain" }),
          }}
        >
          {(expanded ? changes : changes.slice(0, SHOWN)).map((change) => (
            <ChangeRow
              key={change.id}
              change={change}
              actor={people.get(change.actorId)}
              task={byId.get(change.taskId)}
              to={taskPath(workspace, project, change.taskId)}
            />
          ))}
        </Box>
        {loadMore.error && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {loadMore.error}
          </Alert>
        )}
        {changes.length > SHOWN && (
          // pulled out by the buttons' own padding, so their words line up with the list
          <Box sx={{ mt: 1.25, ml: -1, mb: -1, display: "flex", gap: 0.5 }}>
            <Button size="small" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show fewer" : `Show all ${first.data.totalElements}`}
            </Button>
            {expanded && hasMore && (
              <Button size="small" onClick={handleMore} loading={loadMore.submitting}>
                Load more
              </Button>
            )}
          </Box>
        )}
      </>
    );
  }

  return (
    <>
      <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1.5 }}>
        Changes since the start
      </Typography>
      {body}
    </>
  );
};

export default ScopeChanges;
