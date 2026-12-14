import { Box, Typography } from "@mui/material";
import { FILTER_HEIGHT } from "./FilterSelect";

// The top of a report that is headed by its own name: the title with its buttons (`children`, FILTER_HEIGHT tall) on
// the same line, and under it in gray what the report covers (`facts`)
const ReportHeader = ({ title, facts, children }) => (
  <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", columnGap: 2, rowGap: 1.5 }}>
    <Box sx={{ minWidth: 0 }}>
      {/* as tall as the buttons beside it, so they line up */}
      <Typography variant="h5" component="h2" sx={{ minHeight: FILTER_HEIGHT, display: "flex", alignItems: "center" }}>
        {title}
      </Typography>
      {facts && (
        <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
          {facts}
        </Typography>
      )}
    </Box>
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>{children}</Box>
  </Box>
);

export default ReportHeader;
