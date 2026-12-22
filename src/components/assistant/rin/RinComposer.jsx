import { forwardRef } from "react";
import { Box, IconButton, InputBase, Tooltip, Typography } from "@mui/material";
import { alpha, keyframes } from "@mui/material/styles";
import ArrowUpwardRounded from "@mui/icons-material/ArrowUpwardRounded";
import Key from "../../general/Key";
import { hoverTransition, pressable } from "../../../theme/motion";
import { CARD_RADIUS } from "../../../theme/layout";

// one light running once round the edge when the box takes the focus, then fading: a conic wedge on a square much
// larger than the box, turned (transform only) behind the 1px gap the inner box leaves
const lap = keyframes`
  0% { transform: translate(-50%, -50%) rotate(0deg); opacity: 0; }
  12% { opacity: 1; }
  78% { opacity: 1; }
  100% { transform: translate(-50%, -50%) rotate(360deg); opacity: 0; }
`;

const INNER_RADIUS = `calc(${CARD_RADIUS} - 1px)`;

// Where a question to Rin is typed: a quiet hairline at rest; on focus the hairline turns blue with a soft ring and
// one light runs round it (the page's one effect, never on its own). Enter sends, Shift+Enter is a new line. The
// footer has the keys and, past 80% of the limit, the counter. Forwards the textarea's ref (focus after an answer).
const RinComposer = forwardRef(function RinComposer(
  { value, onChange, onSend, placeholder, disabled, sending, invalid, counter, compact = false },
  ref,
) {
  const canSend = !disabled && Boolean(value.trim());
  return (
    <Box
      sx={(theme) => ({
        position: "relative",
        overflow: "hidden",
        p: "1px",
        borderRadius: CARD_RADIUS,
        bgcolor: invalid ? "error.main" : "divider",
        transition: hoverTransition("background-color", "box-shadow"),
        ...(!disabled && { "&:hover:not(:focus-within)": { bgcolor: invalid ? "error.main" : "text.disabled" } }),
        "&:focus-within": {
          bgcolor: invalid ? "error.main" : alpha(theme.palette.primary.main, 0.6),
          boxShadow: `0 0 0 3px ${alpha(invalid ? theme.palette.error.main : theme.palette.primary.main, 0.14)}`,
        },
        "&::before": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "50%",
          width: "max(160%, 480px)",
          aspectRatio: "1",
          opacity: 0,
          transform: "translate(-50%, -50%)",
          background: `conic-gradient(from 0deg, transparent 0deg 290deg, ${alpha(theme.palette.primary.main, 0)} 290deg, ${theme.palette.primary.main} 350deg, transparent 360deg)`,
          pointerEvents: "none",
        },
        "@media (prefers-reduced-motion: no-preference)": {
          "&:focus-within::before": { animation: `${lap} 1.4s cubic-bezier(0.45, 0, 0.25, 1) 1` },
        },
      })}
    >
      <Box sx={{ position: "relative", borderRadius: INNER_RADIUS, bgcolor: "background.paper" }}>
        <InputBase
          inputRef={ref}
          fullWidth
          multiline
          minRows={compact ? 1 : 2}
          maxRows={8}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={onChange}
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter is a new line (and a composing IME keeps its Enter)
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSend();
            }
          }}
          slotProps={{ input: { "aria-label": "Your question", "aria-invalid": Boolean(invalid) || undefined } }}
          sx={{ px: 1.75, pt: 1.5, pb: 0.5, fontSize: 14, lineHeight: 1.5 }}
        />
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, pl: 1.75, pr: 1, pb: 1 }}>
          <Typography
            variant="caption"
            sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center", gap: 0.5, color: "text.secondary" }}
          >
            <Key>↵</Key> to send
            <Box component="span" sx={{ mx: 0.5 }}>
              ·
            </Box>
            <Key>Shift</Key> <Key>↵</Key> new line
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          {counter && (
            <Typography variant="caption" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              {counter}
            </Typography>
          )}
          <Tooltip title="Send (Enter)">
            <span>
              <IconButton
                type="submit"
                disabled={!canSend || sending}
                aria-label="Send question"
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: "8px",
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  ...pressable(0.92),
                  "&:hover": { bgcolor: "primary.dark" },
                  "&.Mui-disabled": { bgcolor: "action.disabledBackground", color: "action.disabled" },
                }}
              >
                <ArrowUpwardRounded sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
});

export default RinComposer;
