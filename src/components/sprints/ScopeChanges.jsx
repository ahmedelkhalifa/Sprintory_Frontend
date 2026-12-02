import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Avatar, Box, Button, Link, Skeleton, Typography } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import SectionCard from "../general/SectionCard";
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
const rowSx = { px: { xs: 2, sm: 2.5 }, py: 1.5 };

// one change as a feed line: who, added / took out, which task (a link, with its title when we know it), and when
const ChangeRow = ({ change, actor, task, to }) => {
  const added = change.action === "ADDED";
  return (
    <Box component="li" sx={{ ...rowSx, display: "flex", gap: 1.5, "& + &": { borderTop: 1, borderColor: "divider" } }}>
      {actor ? (
        <UserAvatar user={actor} size={28} />
      ) : (
        <Avatar sx={{ width: 28, height: 28, bgcolor: "action.selected", color: "text.secondary" }}>
          <PersonOutlineIcon sx={{ fontSize: 16 }} />
        </Avatar>
      )}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          <Box component="span" sx={{ fontWeight: 600 }}>
            {actor ? memberLabel(actor) : "A former member"}
          </Box>{" "}
          <Box component="span" sx={{ fontWeight: 600, color: added ? "success.main" : "warning.main" }}>
            {added ? "added" : "took out"}
          </Box>{" "}
          <Link component={RouterLink} to={to} sx={{ fontWeight: 600 }}>
            {change.taskKey}
          </Link>
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: "block" }}>
          {task ? `${task.title} · ` : ""}
          {formatDate(change.changedAt)}
        </Typography>
      </Box>
    </Box>
  );
};

// Tasks added to or taken out of the active sprint after it started (backend sprints-docs §4), newest first, as a
// feed, PAGE_SIZE at a time with "Load more". The backend sends only the actor's id, so `members` give the names
// and `tasks` the titles.
const ScopeChanges = ({ workspace, project, sprintId, members, tasks }) => {
  const first = useAsync((signal) => listScopeChanges(sprintId, { page: 0, size: PAGE_SIZE }, signal), [sprintId], {
    fallback: "Couldn't load the scope changes.",
    messages: TASK_ERROR_MESSAGES,
  });
  const [more, setMore] = useState([]); // the pages after the first, in order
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
      <Box sx={rowSx}>
        <Alert severity="error">{first.error}</Alert>
      </Box>
    );
  } else if (!first.data) {
    body = (
      <Box sx={{ ...rowSx, ...LOADING_DELAY_SX }}>
        <Skeleton variant="rounded" height={44} />
      </Box>
    );
  } else if (changes.length === 0) {
    body = (
      <Typography variant="body2" color="text.secondary" sx={rowSx}>
        Nothing was added or taken out since the sprint started.
      </Typography>
    );
  } else {
    body = (
      <>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {changes.map((change) => (
            <ChangeRow
              key={change.id}
              change={change}
              actor={people.get(change.actorId)}
              task={byId.get(change.taskId)}
              to={taskPath(workspace, project, change.taskId)}
            />
          ))}
        </Box>
        {(hasMore || loadMore.error) && (
          <Box sx={{ ...rowSx, py: 1, borderTop: 1, borderColor: "divider" }}>
            {loadMore.error && <Alert severity="error" sx={{ mb: 1 }}>{loadMore.error}</Alert>}
            {hasMore && (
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
    <SectionCard title="Changes since the start" count={first.data ? first.data.totalElements : undefined}>
      {body}
    </SectionCard>
  );
};

export default ScopeChanges;
