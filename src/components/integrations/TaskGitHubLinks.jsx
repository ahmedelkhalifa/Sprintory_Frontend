import { useCallback, useState } from "react";
import { Box, Button, Link, Paper, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CallSplitIcon from "@mui/icons-material/CallSplit";
import CommitIcon from "@mui/icons-material/Commit";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ToneChip from "../general/ToneChip";
import { listGitHubLinks } from "../../api/integrationsApi";
import { useAsync } from "../../hooks/useAsync";
import { useReloadOnFocus } from "../reports/useReloadOnFocus";
import { formatDate, timeAgo } from "../../utils/format";
import { GITHUB_LINK_TYPES, GITHUB_TEXTS, githubLinkTitle, pullRequestState, safeGitHubUrl } from "../../utils/github";

const PAGE_SIZE = 20;
const TYPE_ICONS = { BRANCH: CallSplitIcon, COMMIT: CommitIcon, PULL_REQUEST: CallMergeIcon };
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// a pull request's state in its color, like the board's badge
const StateTag = ({ state }) => {
  const meta = pullRequestState(state);
  if (!meta) return null;
  return (
    <Box
      component="span"
      sx={(theme) => ({
        px: 0.75,
        py: 0.25,
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: "nowrap",
        color: paletteColor(theme, meta.tone),
        bgcolor: alpha(paletteColor(theme, meta.tone), 0.12),
      })}
    >
      {meta.label}
    </Box>
  );
};

// one branch, commit or pull request: the type's icon, the title (GitHub's plain text, never HTML), the PR state,
// the author, when, the repository (and that it was disconnected), and the link to GitHub in a new tab
const LinkRow = ({ link }) => {
  const type = GITHUB_LINK_TYPES[link.type] ?? GITHUB_LINK_TYPES.COMMIT;
  const Icon = TYPE_ICONS[link.type] ?? CommitIcon;
  const url = safeGitHubUrl(link.url);
  const title = githubLinkTitle(link);
  return (
    <Box component="li" sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", px: 1.5, py: 1.25, "& + li": { borderTop: 1, borderColor: "divider" } }}>
      <Tooltip title={type.label}>
        <Icon fontSize="small" sx={{ mt: 0.25, color: "text.secondary" }} aria-label={type.label} />
      </Tooltip>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {link.type === "PULL_REQUEST" && <StateTag state={link.state} />}
        </Box>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25, overflowWrap: "anywhere" }}>
          {[link.author, link.repository].filter(Boolean).join(" · ")}
          {link.occurredAt && (
            <Box component="span" title={`${formatDate(link.occurredAt)} ${new Date(link.occurredAt).toLocaleTimeString()}`}>
              {" "}
              · {timeAgo(link.occurredAt)}
            </Box>
          )}
        </Typography>
        {link.repositoryDisconnected && (
          <Box sx={{ mt: 0.5 }}>
            <ToneChip label={GITHUB_TEXTS.disconnected} tag />
          </Box>
        )}
      </Box>
      {url && (
        <Tooltip title="Open on GitHub">
          <Link href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${type.label.toLowerCase()} ${title} on GitHub`} sx={{ display: "inline-flex", mt: 0.25 }}>
            <OpenInNewIcon fontSize="small" />
          </Link>
        </Tooltip>
      )}
    </Box>
  );
};

// A task's or subtask's GitHub section (integrations-docs.md §3.6, §7.3): its branches, commits and pull requests,
// newest first, 20 at a time with "Show more". Hidden while there are none, and also when the list can't be loaded:
// it is extra information, never a reason to show an error on the task. Reloads when the window regains focus, since
// links arrive from GitHub in the background.
const TaskGitHubLinks = ({ project, taskId }) => {
  const [more, setMore] = useState([]); // later pages
  const [loadingMore, setLoadingMore] = useState(false);
  const state = useAsync((signal) => listGitHubLinks(project.id, taskId, { page: 0, size: PAGE_SIZE }, signal), [project.id, taskId], {
    fallback: "",
  });
  const { reload } = state;
  useReloadOnFocus(
    useCallback(() => {
      setMore([]);
      reload();
    }, [reload]),
  );
  const first = state.data;
  if (!first || first.totalElements === 0) return null;

  const links = [...first.content, ...more];
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await listGitHubLinks(project.id, taskId, { page: Math.ceil(links.length / PAGE_SIZE), size: PAGE_SIZE });
      setMore((prev) => [...prev, ...page.content.filter((link) => !links.some((known) => known.id === link.id))]);
    } catch {
      // keep what is shown; the button stays to try again
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <Box sx={{ mt: 4 }} component="section" aria-label="GitHub">
      <Typography sx={{ fontWeight: 600 }}>
        GitHub{" "}
        <Typography component="span" variant="body2" color="text.secondary">
          {first.totalElements}
        </Typography>
      </Typography>
      <Paper elevation={0} sx={{ mt: 1, border: 1, borderColor: "divider", borderRadius: 2 }}>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {links.map((link) => (
            <LinkRow key={link.id} link={link} />
          ))}
        </Box>
      </Paper>
      {links.length < first.totalElements && (
        <Button size="small" onClick={loadMore} loading={loadingMore} sx={{ mt: 1 }}>
          Show more
        </Button>
      )}
    </Box>
  );
};

export default TaskGitHubLinks;
