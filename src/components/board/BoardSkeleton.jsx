import { Box, Skeleton } from "@mui/material";
import { LOADING_DELAY_SX } from "../../theme/motion";

// how many cards each column shows while the board loads
const CARDS = [3, 2, 1, 2];

// The board's shape while it loads: the filter row, then columns with a few cards, where the real ones will be
const BoardSkeleton = () => (
  <Box role="status" aria-label="Loading the board" sx={LOADING_DELAY_SX}>
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, mb: 2 }}>
      <Skeleton variant="rounded" height={40} sx={{ width: { xs: "100%", sm: 384 } }} />
      <Skeleton variant="rounded" width={320} height={40} sx={{ display: { xs: "none", md: "block" } }} />
    </Box>
    <Box sx={{ display: "flex", gap: 2.5, overflow: "hidden" }}>
      {CARDS.map((cards, column) => (
        <Box key={column} sx={{ flex: "1 1 0", minWidth: 256, maxWidth: 420 }}>
          <Box sx={{ height: 44, display: "flex", alignItems: "center", borderBottom: 1, borderColor: "divider", mb: 1.5 }}>
            <Skeleton width={112} />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {Array.from({ length: cards }, (_, card) => (
              <Skeleton key={card} variant="rounded" height={100} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  </Box>
);

export default BoardSkeleton;
