import { useId } from "react";
import { Box, Button, Typography } from "@mui/material";
import { CARD_PX } from "./cardLayout";

// One part of an OverviewPanel, without a box of its own: the title (with an optional quiet count) inside the
// padding and the section's actions on the right, then the content, which brings its own padding (`CARD_PX` on
// the sides). Without a title (a section under the panel's tabs) only the actions show, on the right. `id` / `sx`
// go on the section (e.g. a scroll target and its scroll margin); `subtitle` is up to two lines under the title.
const OverviewSection = ({ id, title, count, subtitle, action, children, sx }) => {
  const titleId = useId();
  const header = title || action;

  return (
    <Box component="section" id={id} aria-labelledby={title ? titleId : undefined} sx={sx}>
      {header && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: title ? "space-between" : "flex-end",
            flexWrap: "wrap",
            columnGap: 1,
            rowGap: 0.5,
            px: CARD_PX,
            pt: title ? 3 : 1.5,
            pb: 0.5,
            minHeight: 32,
          }}
        >
          {title && (
            <Box sx={{ minWidth: 0 }}>
              <Typography id={titleId} variant="h6" component="h2" noWrap sx={{ letterSpacing: "-0.01em" }}>
                {title}
                {count !== undefined && (
                  <Box component="span" sx={{ ml: 1, color: "text.secondary", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                    {count}
                  </Box>
                )}
              </Typography>
              {/* the section's key sentence (the Status headline), so in the text color, up to two lines */}
              {subtitle && (
                <Typography
                  variant="body2"
                  sx={{ mt: 0.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                >
                  {subtitle}
                </Typography>
              )}
            </Box>
          )}
          {action && <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>{action}</Box>}
        </Box>
      )}
      {children}
    </Box>
  );
};

// a section's action: a small neutral text button with its icon (the Overview has no filled buttons). The last one
// in the header pulls into the padding, so its label (not its hover box) lines up with the card's right edge.
export const CardAction = ({ sx, ...props }) => (
  <Button
    size="small"
    color="inherit"
    sx={{ color: "text.secondary", "&:hover": { color: "text.primary" }, "&:last-child": { mr: -1 }, ...sx }}
    {...props}
  />
);

export default OverviewSection;
