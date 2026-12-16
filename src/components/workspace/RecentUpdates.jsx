import { useState } from "react";
import { Avatar, Box, List, ListItemButton, Typography } from "@mui/material";
import { NotificationsNoneOutlined } from "@mui/icons-material";
import GitHubIcon from "@mui/icons-material/GitHub";
import HomeSection from "./HomeSection";
import LoadState from "../general/LoadState";
import UserAvatar from "../general/UserAvatar";
import { useOpenNotification } from "../../hooks/useOpenNotification";
import { timeAgo } from "../../utils/format";
import { isGitHubNotification } from "../../utils/notification";

// who did it: the actor's initials, GitHub's mark for what a merged pull request did (no actor of ours), or a bell
// for other notices without one
const ActorAvatar = ({ actor, type }) => {
  if (actor) return <UserAvatar user={{ userId: actor.id, firstName: actor.name }} size={28} />;
  if (isGitHubNotification(type)) {
    return (
      <Avatar sx={{ width: 28, height: 28, bgcolor: "text.primary", color: "background.paper" }} aria-label="GitHub">
        <GitHubIcon sx={{ fontSize: 17 }} />
      </Avatar>
    );
  }
  return (
    <Avatar sx={{ width: 28, height: 28, bgcolor: "action.selected", color: "text.secondary" }}>
      <NotificationsNoneOutlined sx={{ fontSize: 16 }} />
    </Avatar>
  );
};

// the caller's latest notifications in this workspace (the bell has all of them), loaded by the page (`feed`, a
// useAsync state); a click opens one like the bell does
const RecentUpdates = ({ feed, sx }) => {
  const { opening, itemErrors, open } = useOpenNotification();
  // ids opened from here, read since the list loaded
  const [readHere, setReadHere] = useState(() => new Set());
  const items = feed.data?.content ?? [];

  const markRead = (id) => setReadHere((prev) => new Set(prev).add(id));

  return (
    <HomeSection id="recent-updates" title="Recent updates" sx={sx}>
      <LoadState
        loading={feed.loading && !feed.data}
        error={feed.error}
        onRetry={feed.reload}
        rows={3}
        px={0}
      >
        {items.length === 0 && (
          <Typography variant="body1" sx={{ py: 2, color: "text.secondary" }}>
            Mentions, assignments and sprint changes in this workspace show up here.
          </Typography>
        )}
        <List disablePadding>
          {items.map((n) => {
            const unread = !n.read && !readHere.has(n.id);
            return (
              <ListItemButton
                key={n.id}
                onClick={() => open(n, { onRead: markRead })}
                disabled={opening === n.id}
                sx={{
                  alignItems: "flex-start",
                  gap: 1.5,
                  // the text starts on the column's edge, the gray under the pointer reaches past it
                  mx: -1.5,
                  px: 1.5,
                  py: 1.25,
                }}
              >
                <ActorAvatar actor={n.actor} type={n.type} />
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: unread ? 600 : 400, overflowWrap: "anywhere" }}>
                    {n.message}
                  </Typography>
                  {n.excerpt && (
                    <Typography variant="body2" noWrap sx={{ mt: 0.25, color: "text.secondary" }}>
                      “{n.excerpt}”
                    </Typography>
                  )}
                  {/* every item here is this workspace's, so only the project is named */}
                  <Typography variant="caption" sx={{ display: "block", mt: 0.25, color: "text.secondary" }}>
                    {[n.project?.name, timeAgo(n.createdAt)].filter(Boolean).join(" · ")}
                  </Typography>
                  {itemErrors[n.id] && (
                    <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5 }}>
                      {itemErrors[n.id]}
                    </Typography>
                  )}
                </Box>
                {unread && (
                  <Box
                    role="img"
                    aria-label="Unread"
                    sx={{ width: 8, height: 8, mt: 0.75, flexShrink: 0, borderRadius: "50%", bgcolor: "primary.main" }}
                  />
                )}
              </ListItemButton>
            );
          })}
        </List>
      </LoadState>
    </HomeSection>
  );
};

export default RecentUpdates;
