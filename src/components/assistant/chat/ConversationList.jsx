import { useState } from "react";
import {
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Skeleton,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { fromNow } from "../../../utils/format";
import { conversationTime, expiryText } from "../../../utils/assistantChat";
import { LOADING_DELAY_SX } from "../../../theme/motion";

// the caller's conversations: New conversation on top, then one row each (title, when, how long it's kept) with a ⋯
// menu for Rename and Delete. Nothing here is shared with other members
const ConversationList = ({ list, selectedId, onSelect, onNew, onRename, onDelete, newDisabled }) => {
  const [menu, setMenu] = useState(null);
  const { conversations, loading, error, hasMore, loadMore, reload } = list;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
      <Box sx={{ p: 1.5 }}>
        <Button fullWidth startIcon={<AddIcon />} onClick={onNew} disabled={newDisabled}>
          New conversation
        </Button>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 1, pb: 1 }}>
        {loading && conversations.length === 0 && (
          <Box sx={{ px: 1, ...LOADING_DELAY_SX }}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={44} />
            ))}
          </Box>
        )}
        {!loading && !error && conversations.length === 0 && (
          <Typography variant="body2" sx={{ px: 1, py: 1.5, color: "text.secondary" }}>
            No conversations yet. Ask a question to start one.
          </Typography>
        )}
        <List dense disablePadding aria-label="Your conversations">
          {conversations.map((conversation) => {
            const selected = conversation.id === selectedId;
            const when = conversationTime(conversation);
            return (
              <ListItem
                key={conversation.id}
                disablePadding
                secondaryAction={
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label={`More actions for ${conversation.title}`}
                    aria-haspopup="menu"
                    onClick={(event) => setMenu({ anchor: event.currentTarget, conversation })}
                  >
                    <MoreHorizIcon fontSize="small" />
                  </IconButton>
                }
              >
                <ListItemButton
                  selected={selected}
                  aria-current={selected ? "true" : undefined}
                  onClick={() => onSelect(conversation.id)}
                  sx={{ borderRadius: 1.5, pr: 5 }}
                >
                  <ListItemText
                    primary={conversation.title}
                    secondary={[when && fromNow(when), expiryText(conversation)].filter(Boolean).join(" · ")}
                    slotProps={{
                      primary: { noWrap: true, title: conversation.title },
                      secondary: { noWrap: true, variant: "caption" },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
        {error && (
          <Box sx={{ px: 1, py: 1 }}>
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
