import { Box } from "@mui/material";

// a tab's label with its count beside it in gray, once the list has loaded
const CountLabel = ({ text, count }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "baseline", gap: 0.75 }}>
    {text}
    {count !== undefined && (
      <Box component="span" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums", fontWeight: 400 }}>
        {count}
      </Box>
    )}
  </Box>
);

export default CountLabel;
