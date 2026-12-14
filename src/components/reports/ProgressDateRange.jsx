import { useState } from "react";
import { Box, Button, Popover, Stack, TextField, Typography } from "@mui/material";
import { FilterButton } from "./FilterSelect";
import { validateProgressRange } from "../../utils/progressReport";

// The Progress report's date filter: one box like the filters beside it ("Nov 11 – Dec 11"), which opens the From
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
            <FilterButton
                on={custom}
                onClick={open}
                aria-haspopup="dialog"
                aria-expanded={Boolean(anchor)}
                aria-label={`Trend dates: ${label}`}
                sx={sx}
            >
                {label}
            </FilterButton>
            <Popover
                open={Boolean(anchor)}
                anchorEl={anchor}
                onClose={close}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                slotProps={{ paper: { sx: { mt: 0.75, p: 2, width: 300, maxWidth: "calc(100vw - 32px)" } } }}
            >
                <Box component="form" onSubmit={apply} noValidate aria-label="Trend dates">
                    <Typography variant="subtitle1" component="h3" sx={{ mb: 0.5 }}>
                        Trend dates
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 2, color: "text.secondary" }}>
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
