import { useRef, useState } from "react";
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Stack, TextField,
  Tooltip, Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import { CALENDAR_TEXTS } from "../../utils/calendarFeed";

// The feed's URL right after it was created or regenerated (integrations-docs.md §7.5 step 4): the server keeps only
// a hash, so this is the one time it can be shown. A read-only field with Copy, and the three notes. Nothing here
// stores the URL; closing the window forgets it.
const FeedLinkDialog = ({ open = true, title, url, onClose }) => {
  const field = useRef(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // no clipboard access (an old browser, http): select it so Ctrl/⌘+C works
      field.current?.select();
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="warning">{CALENDAR_TEXTS.private}</Alert>
          <TextField
            label="Calendar link"
            value={url}
            fullWidth
            inputRef={field}
            onFocus={(event) => event.target.select()}
            slotProps={{
              input: {
                readOnly: true,
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title={copied ? "Copied" : "Copy link"}>
                      <IconButton onClick={copy} edge="end" aria-label={copied ? "Copied" : "Copy link"}>
                        {copied ? <CheckIcon color="success" /> : <ContentCopyIcon />}
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Typography variant="body2" color="text.secondary">
            {CALENDAR_TEXTS.howTo}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {CALENDAR_TEXTS.once}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FeedLinkDialog;
