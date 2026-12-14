import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Alert, Box, Divider, List, ListItem, Stack, Typography } from "@mui/material";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineOutlined";
import LoadState from "../general/LoadState";
import SectionCard from "../general/SectionCard";
import FeedActions from "../integrations/FeedActions";
import { useFeedActions } from "../integrations/useFeedActions";
import { listCalendarFeeds } from "../../api/calendarFeedsApi";
import { listProjects } from "../../api/projectsApi";
import { useWorkspaces } from "../../context/WorkspaceContext";
import { useAsync } from "../../hooks/useAsync";
import { CALENDAR_TEXTS, projectFeedRows } from "../../utils/calendarFeed";
import { formatDate } from "../../utils/format";
import { MAX_PAGE_SIZE, readAllPages } from "../../utils/page";
import { reveal } from "../../theme/motion";

const edge = { px: { xs: 2, sm: 3 } };

// one feed: an icon, its name and what it holds, when the current link was made, and its buttons
const FeedRow = ({ Icon, title, subtitle, createdAt, actions, feed, canCreate }) => (
  <ListItem divider sx={{ ...edge, py: 1.75, gap: 2, flexWrap: { xs: "wrap", sm: "nowrap" } }}>
    <Icon sx={{ color: "text.secondary", display: { xs: "none", sm: "block" } }} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
        {title}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div">
        {subtitle}
        {createdAt ? ` · Link created on ${formatDate(createdAt)}` : " · No link yet"}
      </Typography>
    </Box>
    <FeedActions feed={feed} exists={Boolean(createdAt)} canCreate={canCreate} actions={actions} />
  </ListItem>
);

// /settings > Calendar feeds (R28, PMP-59, integrations-docs.md §7.5): the caller's personal feed (due dates of the
// tasks assigned to them, in all their projects) and one feed per project they can create one for (CALENDAR_FEED:
// every role but Viewer), plus any project they already have one of. A link is shown only once, right after it is
// created or regenerated; the list itself never has URLs. The projects come from every workspace in the sidebar.
const CalendarFeedsSettings = () => {
  const { workspaces = [] } = useWorkspaces() ?? {};
  const feeds = useAsync((signal) => listCalendarFeeds(signal), [], { fallback: "Couldn't load your calendar feeds." });
  const projects = useAsync(
    async (signal) => {
      const lists = await Promise.all(
        workspaces.map(async (workspace) => {
          const items = await readAllPages((page) => listProjects(workspace.id, { page, size: MAX_PAGE_SIZE }, signal));
          return items.map((project) => ({ project, workspace }));
        }),
      );
      return lists.flat();
    },
    [workspaces.map((workspace) => workspace.id).join(",")],
    { fallback: "Couldn't load your projects." },
  );
  const actions = useFeedActions(feeds.reload);
  // opened from a project's Integrations ("…are in Settings"): bring this card into view once it has loaded
  const { hash } = useLocation();
  const box = useRef(null);
  const loaded = Boolean(feeds.data && projects.data);
  useEffect(() => {
    if (hash === "#calendar-feeds" && loaded) box.current?.scrollIntoView({ block: "start" });
  }, [hash, loaded]);

  const ready = feeds.data && projects.data;
  const error = feeds.error || projects.error;
  const rows = ready ? projectFeedRows(projects.data, feeds.data.projects) : [];

  return (
    <Box id="calendar-feeds" ref={box} sx={{ scrollMarginTop: 80 }}>
      <SectionCard title="Calendar feeds">
        <Typography variant="body2" color="text.secondary" sx={{ ...edge, pt: 2, pb: 1.5 }}>
          Subscribe to your dates in Google Calendar, Outlook or Apple Calendar. Events are all-day and read-only.{" "}
          {CALENDAR_TEXTS.private}
        </Typography>
        <Divider />
        {!ready ? (
          <LoadState
            loading={!error}
            error={error}
            onRetry={() => {
              feeds.reload();
              projects.reload();
            }}
            rows={3}
          />
        ) : (
          <Box sx={reveal(0)}>
            <List disablePadding aria-label="Personal feed">
              <FeedRow
                Icon={PersonOutlineIcon}
                title="My tasks"
                subtitle="Due dates of the tasks assigned to you, in all your projects"
                createdAt={feeds.data.personal?.createdAt}
                feed={{ type: "personal" }}
                canCreate
                actions={actions}
              />
            </List>
            <Typography variant="overline" color="text.secondary" component="h3" sx={{ ...edge, display: "block", pt: 1.5 }}>
              Project feeds
            </Typography>
            {rows.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ ...edge, pb: 2 }}>
                No projects to subscribe to. Viewers can&apos;t create calendar feeds.
              </Typography>
            ) : (
              <List disablePadding aria-label="Project feeds" sx={{ "& > li:last-of-type": { borderBottom: 0 } }}>
                {rows.map((row) => (
                  <FeedRow
                    key={row.projectId}
                    Icon={EventOutlinedIcon}
                    title={`${row.name} (${row.key})`}
                    subtitle={`Sprints, milestones and task due dates${row.workspaceName ? ` · ${row.workspaceName}` : ""}`}
                    createdAt={row.createdAt}
                    feed={{ type: "project", projectId: row.projectId, name: row.name }}
                    canCreate={row.canCreate}
                    actions={actions}
                  />
                ))}
              </List>
            )}
          </Box>
        )}
        <Divider />
        <Stack spacing={1} sx={{ ...edge, py: 1.75 }}>
          {actions.error && (
            <Alert severity="error" onClose={actions.clearError}>
              {actions.error}
            </Alert>
          )}
          <Typography variant="caption" color="text.secondary">
            Calendar apps refresh a feed on their own schedule: Google Calendar can take up to a day, Outlook and Apple a
            few hours, so changes are not instant. A project&apos;s events leave your feeds once you lose access to it.
          </Typography>
        </Stack>
      </SectionCard>
      {actions.dialogs}
    </Box>
  );
};

export default CalendarFeedsSettings;
