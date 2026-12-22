import { useState } from "react";
import { Box, Button, ButtonBase, IconButton, Menu, MenuItem, Skeleton, Typography } from "@mui/material";
import EditNoteRounded from "@mui/icons-material/EditNoteRounded";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { fromNow } from "../../../utils/format";
import { conversationTime, expiryText } from "../../../utils/assistantChat";
import { LOADING_DELAY_SX, hoverTransition, pressable } from "../../../theme/motion";

// one conversation: its title and when, the open one like the Teams list's; the ⋯ shows under the pointer, on focus
// and on the open one
const ConversationRow = ({ conversation, selected, onSelect, onMenu }) => {
  const when = conversationTime(conversation);
  const meta = [when && fromNow(when), expiryText(conversation)].filter(Boolean).join(" · ");
  return (
    <Box
      component="li"
      sx={{
        position: "relative",
        listStyle: "none",
        "& .row-more": { opacity: selected ? 1 : 0, transition: hoverTransition("opacity") },
        "&:hover .row-more, &:focus-within .row-more": { opacity: 1 },
        "@media (hover: none)": { "& .row-more": { opacity: 1 } },
      }}
    >
      <ButtonBase
        onClick={() => onSelect(conversation.id)}
        aria-current={selected ? "true" : undefined}
        sx={{
          width: "100%",
          flexDirection: "column",
          alignItems: "stretch",
          textAlign: "left",
          pl: 1.5,
          pr: 5,
          py: 0.875,
          borderRadius: 1.5,
          color: selected ? "navActive.text" : "text.primary",
          bgcolor: selected ? "navActive.background" : "transparent",
          ...pressable(0.98, hoverTransition("background-color", "color")),
          "@media (hover: hover)": { "&:hover": { bgcolor: selected ? "navActive.hover" : "action.hover" } },
          "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
        }}
      >
        <Typography component="span" variant="body2" noWrap title={conversation.title} sx={{ fontWeight: selected ? 600 : 500 }}>
          {conversation.title}
        </Typography>
        {meta && (
          <Typography component="span" variant="caption" noWrap sx={{ color: selected ? "inherit" : "text.secondary", opacity: selected ? 0.8 : 1 }}>
            {meta}
          </Typography>
        )}
      </ButtonBase>
      <IconButton
        className="row-more"
        size="small"
        aria-label={`More actions for ${conversation.title}`}
        aria-haspopup="menu"
        onClick={(event) => onMenu(event.currentTarget, conversation)}
        // centred without a transform: the theme's press scales it
        sx={{ position: "absolute", right: 4, top: 0, bottom: 0, my: "auto", height: 28, width: 28, color: "text.secondary" }}
      >
        <MoreHorizIcon fontSize="small" />
      </IconButton>
    </Box>
  );
};

// the caller's conversations: New conversation on top, then one row each (title, when, how long it's kept) with a ⋯
// menu for Rename and Delete. Nothing here is shared with other members
const ConversationList = ({ list, selectedId, onSelect, onNew, onRename, onDelete, newDisabled }) => {
  const [menu, setMenu] = useState(null);
  const { conversations, loading, error, hasMore, loadMore, reload } = list;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <Box sx={{ p: 1.5, pb: 1 }}>
        <Button variant="outlined" fullWidth startIcon={<EditNoteRounded />} onClick={onNew} disabled={newDisabled}>
          New conversation
        </Button>
      </Box>
      <Typography variant="caption" component="h3" sx={{ px: 2.5, pt: 1, pb: 0.5, fontWeight: 600, color: "text.secondary" }}>
        Your conversations
      </Typography>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 1, pb: 1 }}>
        {loading && conversations.length === 0 && (
          <Box sx={{ px: 1.5, ...LOADING_DELAY_SX }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={44} />
            ))}
          </Box>
        )}
        {!loading && !error && conversations.length === 0 && (
          <Typography variant="body2" sx={{ px: 1.5, py: 1, color: "text.secondary" }}>
            Nothing yet. Your first question starts one.
          </Typography>
        )}
        <Box component="ul" aria-label="Your conversations" sx={{ m: 0, p: 0, display: "grid", gap: 0.25 }}>
          {conversations.map((conversation) => (
            <ConversationRow
              key={conversation.id}
              conversation={conversation}
              selected={conversation.id === selectedId}
              onSelect={onSelect}
              onMenu={(anchor, c) => setMenu({ anchor, conversation: c })}
            />
          ))}
        </Box>
        {error && (
          <Box sx={{ px: 1.5, py: 1 }}>
            <Typography variant="body2" sx={{ color: "error.main" }}>
              {error}
            </Typography>
            <Button size="small" onClick={conversations.length ? loadMore : reload} sx={{ mt: 0.5 }}>
              Try again
            </Button>
          </Box>
        )}
        {hasMore && !error && (
          <Button size="small" fullWidth onClick={loadMore} loading={loading} sx={{ mt: 0.5 }}>
            Show more
          </Button>
        )}
      </Box>
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            onRename(menu.conversation);
            setMenu(null);
          }}
        >
          Rename
        </MenuItem>
        <MenuItem
          onClick={() => {
            onDelete(menu.conversation);
            setMenu(null);
          }}
          sx={{ color: "error.main" }}
        >
          Delete
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default ConversationList;
