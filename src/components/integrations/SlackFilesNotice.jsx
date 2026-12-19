import { Alert } from "@mui/material";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import { getSlackSettings } from "../../api/slackApi";
import { useAsync } from "../../hooks/useAsync";
import { fileSharingText } from "../../utils/slack";

// For people who can upload project files (slack-docs.md §12.1): which Slack channels get a copy of every new one.
// Only information, so uploading never waits for it: while it loads, when no channel gets files, and when the Slack
// settings can't be loaded, nothing shows. Everyone who can open the project may read those settings. A manager can
// turn file sync on meanwhile, so it loads again when the window regains focus.
const SlackFilesNotice = ({ projectId, sx }) => {
  const settings = useAsync((signal) => getSlackSettings(projectId, signal), [projectId]);
  useReloadOnFocus(settings.reload);
  const text = fileSharingText(settings.data);
  if (!text) return null;

  return (
    <Alert severity="info" role="status" sx={sx}>
      {text}
    </Alert>
  );
};

export default SlackFilesNotice;
