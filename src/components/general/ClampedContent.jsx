import { useEffect, useRef, useState } from "react";
import { Box, Button } from "@mui/material";

// the cut-off bottom fades out with a mask, so no color is needed (works on any background, in dark mode too); only
// about the last line fades
const FADE = "linear-gradient(to bottom, black calc(100% - 28px), transparent)";

// Content taller than `maxHeight` is cut there and fades out, with a "Show more" button under it (like Jira's
// "Show full description"). Short content shows as it is, without the button. The button sits outside `children`,
// so a click on it never reaches a click handler inside them.
const ClampedContent = ({ maxHeight = 160, moreLabel = "Show more", lessLabel = "Show less", children }) => {
  const inner = useRef(null);
  const [tall, setTall] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // measured whenever the content's size changes (an edit, a wider window)
  useEffect(() => {
    const node = inner.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(() => setTall(node.scrollHeight > maxHeight + 1));
    observer.observe(node);
    return () => observer.disconnect();
  }, [maxHeight]);

  const clamped = tall && !expanded;

  return (
    <Box>
      <Box
        sx={
          clamped
            ? { maxHeight, overflow: "hidden", maskImage: FADE, WebkitMaskImage: FADE }
            : undefined
        }
      >
        <Box ref={inner}>{children}</Box>
      </Box>
      {tall && (
        <Button
          size="small"
          color="inherit"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          sx={{ mt: 1, color: "text.secondary" }}
        >
          {expanded ? lessLabel : moreLabel}
        </Button>
      )}
    </Box>
  );
};

export default ClampedContent;
