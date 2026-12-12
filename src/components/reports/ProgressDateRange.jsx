import { useState } from "react";
import { Box, Button, Popover, Stack, TextField, Typography } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { validateProgressRange } from "../../utils/progressReport";

// The Progress report's date filter: one box like the selects beside it ("Nov 11 – Dec 11"), which opens the From
// and To fields. Nothing is sent until Apply, so a half-picked range never asks the backend (both dates or neither).
const ProgressDateRange = ({ from, to, label, custom, onApply, onReset, sx }) => {
    const [anchor, setAnchor] = useState(null);
    const [draft, setDraft] = useState({ from: "", to: "" });
    const error = validateProgressRange(draft);
    const complete = Boolean(draft.from && draft.to);

    const open = (event) => {
        setDraft({ from: from ?? "", to: to ?? "" });
        setAnchor(event.currentTarget);
    };
    const close = () => setAnchor(null);

    const apply = (event) => {
        event.preventDefault();
        if (error || !complete) return;
        onApply(draft);
        close();
    };

    const reset = () => {
        onReset();
        close();
    };

    return (
        <>
            <Button
                variant="outlined"
                color="inherit"
                onClick={open}
                aria-haspopup="dialog"
                aria-expanded={Boolean(anchor)}
                aria-label={`Trend dates: ${label}`}
                endIcon={<ArrowDropDownIcon />}
                sx={{
                    height: 32,
                    justifyContent: "space-between",
                    typography: "body2",
                    fontWeight: "fontWeightMedium",
                    pl: 1.75,
                    pr: 1,
                    // soft blue like a selected filter, as the selects beside it (no border); the theme makes outlined
                    // buttons neutral with this same three-class selector, so the color has to use it too
                    "&.MuiButton-outlined.MuiButton-colorInherit": {
                        color: "navActive.text",
                        borderColor: "transparent",
                        bgcolor: "navActive.background",
                        "&:hover": { bgcolor: "navActive.hover", borderColor: "transparent" },
                    },
                    ...sx,
                }}
            >
                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                    {label}
                </Box>
            </Button>
            <Popover
                open={Boolean(anchor)}
                anchorEl={anchor}
                onClose={close}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                slotProps={{ paper: { sx: { mt: 0.5, p: 2, width: 300, maxWidth: "calc(100vw - 32px)" } } }}
            >
                <Box component="form" onSubmit={apply} noValidate aria-label="Trend dates">
                    <Typography variant="subtitle1" component="h3" sx={{ mb: 0.5 }}>
                        Trend dates
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        The weeks shown in Created vs completed.
                    </Typography>
                    <Stack spacing={2}>
                        <TextField
                            type="date"
                            size="small"
                            label="From"
                            value={draft.from}
                            onChange={(e) => setDraft((prev) => ({ ...prev, from: e.target.value }))}
                            error={complete && Boolean(error)}
                            slotProps={{ inputLabel: { shrink: true } }}
                            fullWidth
                        />
                        <TextField
                            type="date"
                            size="small"
                            label="To"
                            value={draft.to}
                            onChange={(e) => setDraft((prev) => ({ ...prev, to: e.target.value }))}
                            error={complete && Boolean(error)}
                            helperText={complete ? error : ""}
                            slotProps={{ inputLabel: { shrink: true } }}
                            fullWidth
                        />
                    </Stack>
                    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 2 }}>
                        <Button variant="text" onClick={reset} disabled={!custom}>
                            Last 30 days
                        </Button>
                        <Button type="submit" variant="contained" disabled={!complete || Boolean(error)}>
                            Apply
                        </Button>
                    </Box>
                </Box>
            </Popover>
        </>
    );
};

export default ProgressDateRange;
