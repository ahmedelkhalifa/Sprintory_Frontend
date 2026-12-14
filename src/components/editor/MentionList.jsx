import { forwardRef, useImperativeHandle, useState } from "react";
import { Box, List, ListItemButton, ListItemText, Paper, Typography } from "@mui/material";

// The @ suggestion list, rendered by TipTap's ReactRenderer (so inside the editor's React tree and theme).
// `items` come from mentionSuggestion, `command(item)` inserts one. The parent forwards the arrow keys and Enter.
const MentionList = forwardRef(({ items, command }, ref) => {
  const [selected, setSelected] = useState(0);
  // the list changes while typing: keep the selection inside it
  const index = Math.min(selected, Math.max(items.length - 1, 0));

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === "ArrowUp") {
        setSelected((index + items.length - 1) % items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        setSelected((index + 1) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        command(items[index]);
        return true;
      }
      return false;
    },
  }));

  return (
    // the app's menu look: an overlay shadow (elevation 8, like Menu) and its rows 4px in
    <Paper elevation={8} sx={{ width: 280, maxWidth: "90vw", maxHeight: 260, overflowY: "auto", py: 0.5, borderRadius: 2 }}>
      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1 }}>
          No matching members or teams
        </Typography>
      ) : (
        <List dense disablePadding role="listbox" aria-label="Mention suggestions">
          {items.map((item, i) => (
            <ListItemButton
              key={`${item.kind}-${item.id}`}
              selected={i === index}
              role="option"
              aria-selected={i === index}
              // keep the editor focused, so the mention goes where the caret is
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => command(item)}
              sx={{ mx: 0.5, px: 1.5, borderRadius: 1 }}
            >
              <ListItemText
                primary={
                  <Box component="span" sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                    <Box component="span" sx={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>
                      {item.label}
                    </Box>
                    {/* a quiet word, not a chip */}
                    {item.kind === "team" && (
                      <Box component="span" sx={{ color: "text.secondary", fontSize: 12, flexShrink: 0 }}>
                        Team
                      </Box>
                    )}
                  </Box>
                }
                secondary={item.detail}
                slotProps={{ secondary: { noWrap: true, fontSize: 12 } }}
              />
            </ListItemButton>
          ))}
        </List>
      )}
    </Paper>
  );
});

MentionList.displayName = "MentionList";

export default MentionList;
