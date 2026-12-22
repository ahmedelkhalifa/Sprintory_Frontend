import { Box, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { labelParts } from "../../utils/proposal";

// The proposal card's small parts (PMP-200 / PMP-201), shared by the task changes and the management ones, so both read
// the same: an item's name, its field rows, "was → now" and a warning line. All plain text.

// an item's name, its task key gray in front ("APL-7  Fix login timeout"); `children` replaces it (a link once applied)
export const ItemTitle = ({ label, children }) => {
  const { key, rest } = labelParts(label);
  return (
    <Typography variant="body2" component="div" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
      {children ?? (
        <>
          {key && (
            <Box component="span" sx={{ color: "text.secondary", fontWeight: 400, mr: 0.75 }}>
              {key}
            </Box>
          )}
          {rest}
        </>
      )}
    </Typography>
  );
};

// one field of an item: its name in a gray column, what happens to it beside (under it on a phone)
export const ChangeRow = ({ label, children }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "1fr", sm: "112px minmax(0, 1fr)" },
      columnGap: 1.5,
      rowGap: 0.25,
      py: 0.375,
    }}
  >
    <Typography variant="caption" sx={{ color: "text.secondary", pt: { sm: 0.25 }, overflowWrap: "anywhere" }}>
      {label}
    </Typography>
    <Box sx={{ minWidth: 0 }}>{children}</Box>
  </Box>
);

const textSx = { overflowWrap: "anywhere", whiteSpace: "pre-wrap" };

// an empty value
const None = () => (
  <Box component="span" sx={{ color: "text.secondary", fontStyle: "italic" }}>
    None
  </Box>
);

// a value as text: "None" when empty
export const PlainValue = ({ children }) => (
  <Typography component="span" variant="body2" sx={{ display: "block", ...textSx }}>
    {children ?? <None />}
  </Typography>
);

// "Medium → High" as a diff without colors: what goes is gray and struck through, what comes is plain and a little
// heavier, so the eye lands on the new value. An empty side is "None", never struck; without `now` at all the new
// value follows under it (a whole rich text)
export const WasNow = ({ was, now }) => (
  <Typography
    component="span"
    variant="body2"
    sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 0.75, ...textSx }}
  >
    {was == null ? (
      <None />
    ) : (
      <Box
        component="span"
        sx={{ color: "text.secondary", textDecoration: "line-through", textDecorationColor: (theme) => theme.palette.text.disabled }}
      >
        {was}
      </Box>
    )}
    <ArrowForwardRoundedIcon aria-label="changes to" sx={{ fontSize: 14, color: "text.secondary", alignSelf: "center" }} />
    {now === undefined ? null : now == null ? (
      <None />
    ) : (
      <Box component="span" sx={{ fontWeight: 500 }}>
        {now}
      </Box>
    )}
  </Typography>
);

const NOTE_ICONS = {
  warning: { Icon: WarningAmberRoundedIcon, color: "warning.main" },
  error: { Icon: ErrorOutlineRoundedIcon, color: "error.main" },
};

// a warning or a failure as one line with its icon, never a filled box: the change stays the loudest thing on the card
export const NoteLine = ({ tone = "warning", small = false, children }) => {
  const { Icon, color } = NOTE_ICONS[tone] ?? NOTE_ICONS.warning;
  return (
    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
      <Icon aria-hidden sx={{ fontSize: 16, color, mt: small ? "1px" : "2px", flexShrink: 0 }} />
      <Typography variant={small ? "caption" : "body2"} sx={{ minWidth: 0, ...textSx, ...(small && { color: "text.secondary" }) }}>
        {children}
      </Typography>
    </Box>
  );
};
