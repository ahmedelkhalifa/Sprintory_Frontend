import { useRef } from "react";
import { Button, Tooltip } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ThumbUp, ThumbUpOutlined } from "@mui/icons-material";
import { RETRO_ERROR_MESSAGES } from "../../constants/retro";
import { canToggleVote, votesText } from "../../utils/retro";

// the caller's vote on a card: light blue, so it's easy to find without looking like the page's main button
const votedSx = {
  color: "navActive.text",
  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
  "&:hover": { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.16) },
};

// A card's votes as a quiet button, off when the caller has no vote left to give. The count changes once the backend
// has answered, because others vote at the same time. `onVote(item)` votes or takes it back.
const RetroVoteButton = ({ item, votesLeft, onVote }) => {
  const busy = useRef(false);
  const allowed = canToggleVote(item, votesLeft);
  const hint = item.votedByMe ? "Remove your vote" : "Vote for this card";
  const Icon = item.votedByMe ? ThumbUp : ThumbUpOutlined;

  // a second click before the answer would send the same vote twice. A ref, because state only changes with the next
  // draw; and not `disabled` meanwhile, because that loses the focus
  const toggle = async () => {
    if (busy.current) return;
    busy.current = true;
    await onVote(item);
    busy.current = false;
  };

  return (
    <Tooltip title={allowed ? hint : RETRO_ERROR_MESSAGES.NO_VOTES_LEFT}>
      {/* the span keeps the tooltip working while the button is disabled */}
      <span>
        <Button
          size="small"
          color="inherit"
          onClick={toggle}
          disabled={!allowed}
          aria-pressed={item.votedByMe}
          aria-label={`Vote: ${votesText(item.voteCount)}`}
          sx={{
            minWidth: 36,
            height: 28,
            px: 1,
            py: 0,
            gap: 0.5,
            fontVariantNumeric: "tabular-nums",
            color: "text.secondary",
            ...(item.votedByMe && votedSx),
          }}
        >
          <Icon sx={{ fontSize: 16 }} />
          {item.voteCount > 0 && item.voteCount}
        </Button>
      </span>
    </Tooltip>
  );
};

export default RetroVoteButton;
