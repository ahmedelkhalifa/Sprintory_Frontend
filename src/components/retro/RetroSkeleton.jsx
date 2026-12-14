import { Box, Skeleton } from "@mui/material";
import { LOADING_DELAY_SX } from "../../theme/motion";

// how many cards each column shows while the retro loads
const CARDS = [2, 3, 1];

// The retro's shape while it loads: the title and recap, then the three columns
const RetroSkeleton = () => (
  <Box role="status" aria-label="Loading the retrospective" sx={LOADING_DELAY_SX}>
    <Skeleton width={260} height={28} />
    <Skeleton width={340} sx={{ mt: 1, maxWidth: "100%" }} />
    <Box
      sx={{
        mt: 4,
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" },
        columnGap: 3,
        rowGap: 3,
      }}
    >
      {CARDS.map((cards, column) => (
        <Box key={column}>
          <Box sx={{ height: 40, display: "flex", alignItems: "center", borderBottom: 1, borderColor: "divider", mb: 1.5 }}>
            <Skeleton width={88} />
          </Box>
          <Box sx={{ display: "grid", gap: 1 }}>
            {Array.from({ length: cards }, (_, card) => (
              <Skeleton key={card} variant="rounded" height={84} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  </Box>
);

export default RetroSkeleton;
