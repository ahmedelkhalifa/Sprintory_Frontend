import { Box, Tooltip } from "@mui/material";
import { alpha } from "@mui/material/styles";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import { pullRequestBadge } from "../../utils/github";

// read a palette color from its path, e.g. "pullRequest.merged"
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// A small pill for a task's latest linked pull request (TaskResponse.pullRequest, integrations-docs.md §3.7): a merge
// icon and "#12" in the state's color (open green, merged purple, closed grey) on a tint of it, the state in words in
// the tooltip and for screen readers. With `link` it opens the pull request on GitHub in a new tab; on a board card
// the click, the press and Enter stay with the badge so they don't open the task or start a drag.
const PullRequestBadge = ({ pullRequest, link = true }) => {
  const badge = pullRequestBadge(pullRequest);
  if (!badge) return null;
  const linked = link && badge.url?.startsWith("https://");
  const stop = (event) => event.stopPropagation();

  return (
    <Tooltip title={badge.label}>
      <Box
        component={linked ? "a" : "span"}
        {...(linked
          ? { href: badge.url, target: "_blank", rel: "noopener noreferrer", onClick: stop, onPointerDown: stop, onKeyDown: stop }
          : {})}
        aria-label={badge.label}
        sx={(theme) => ({
          display: "inline-flex",
          alignItems: "center",
          gap: 0.25,
          height: 20,
          px: 0.75,
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1,
          whiteSpace: "nowrap",
          textDecoration: "none",
          color: paletteColor(theme, badge.tone),
          bgcolor: alpha(paletteColor(theme, badge.tone), 0.12),
          "&:hover": linked ? { bgcolor: alpha(paletteColor(theme, badge.tone), 0.2) } : undefined,
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
        })}
      >
        <CallMergeIcon sx={{ fontSize: 14 }} />
        {badge.text}
      </Box>
    </Tooltip>
  );
};

export default PullRequestBadge;
