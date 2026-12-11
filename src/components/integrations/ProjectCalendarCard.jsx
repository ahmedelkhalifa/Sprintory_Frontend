import { Alert, Box, Link, Stack, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import FeedActions from "./FeedActions";
import LoadState from "../general/LoadState";
import SectionCard from "../general/SectionCard";
import { useFeedActions } from "./useFeedActions";
import { listCalendarFeeds } from "../../api/calendarFeedsApi";
import { useAsync } from "../../hooks/useAsync";
import { canCreateProjectFeed } from "../../utils/calendarFeed";
import { formatDate } from "../../utils/format";
import { reveal } from "../../theme/motion";

const edge = { px: { xs: 2, sm: 3 } };

// Project settings > Integrations > Calendar (integrations-docs.md §5.3-5.4, §7.5 step 3: "a project's page can also
// offer it"): the caller's own iCal feed of this project, with sprints, milestones and task due dates. Create /
// Regenerate need CALENDAR_FEED (every role but Viewer) and a writable project; Delete is always allowed. The same
// rows for every project are on the user's Settings page.
const ProjectCalendarCard = ({ project, workspace }) => {
  const feeds = useAsync((signal) => listCalendarFeeds(signal), [], { fallback: "Couldn't load your calendar feeds." });
  const actions = useFeedActions(feeds.reload);
  const mine = feeds.data?.projects?.find((feed) => feed.projectId === project.id);
  const canCreate = canCreateProjectFeed(project, workspace);
  const feed = { type: "project", projectId: project.id, name: project.name };

  return (
    <SectionCard title="Calendar">
      {!feeds.data ? (
        <LoadState loading={!feeds.error} error={feeds.error} onRetry={feeds.reload} rows={1} />
      ) : (
        <Box sx={{ ...edge, py: 2, ...reveal(0) }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
            <EventOutlinedIcon sx={{ color: "text.secondary", display: { xs: "none", sm: "block" } }} />
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Project calendar feed
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {mine
                  ? `Your link was created on ${formatDate(mine.createdAt)}. Sprints, milestones and task due dates of ${project.name} appear in your calendar.`
                  : `Subscribe to the sprints, milestones and task due dates of ${project.name} in Google Calendar, Outlook or Apple Calendar.`}
              </Typography>
            </Box>
            <FeedActions feed={feed} exists={Boolean(mine)} canCreate={canCreate} actions={actions} />
          </Stack>
          {!canCreate && !mine && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
              {project.permissions?.includes("CALENDAR_FEED")
                ? "Calendar feeds can't be created while the project is completed or archived."
                : "Viewers can't create calendar feeds."}
            </Typography>
          )}
          {actions.error && (
            <Alert severity="error" sx={{ mt: 1.5 }} onClose={actions.clearError}>
              {actions.error}
            </Alert>
          )}
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1.5 }}>
            Your personal feed and the feeds of all your projects are in{" "}
            <Link component={RouterLink} to="/settings#calendar-feeds" underline="hover">
              Settings
            </Link>
            .
          </Typography>
        </Box>
      )}
      {actions.dialogs}
    </SectionCard>
  );
};

export default ProjectCalendarCard;
