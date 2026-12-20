import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import { sourceLink, sourceTypeLabel } from "../../utils/insight";

// where the facts come from: a link to the task, sprint, person's page, ... or its name alone without a safe link
// shared by the Why? window, the chat's answers and the summaries (PMP-199)
const SourceList = ({ sources, onOpen }) => (
  <Box component="ul" sx={{ m: 0, p: 0 }}>
    {sources.map((source) => {
      const to = sourceLink(source);
      return (
        <Box
          component="li"
          key={`${source.type}:${source.id}:${source.link}`}
          sx={{ listStyle: "none", display: "flex", alignItems: "baseline", gap: 1, py: 0.5 }}
        >
          <Typography variant="caption" sx={{ color: "text.secondary", width: 88, flexShrink: 0 }}>
            {sourceTypeLabel(source.type)}
          </Typography>
          <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {to ? (
              <Link component={RouterLink} to={to} underline="hover" onClick={onOpen}>
                {source.label}
              </Link>
            ) : (
              source.label
            )}
          </Typography>
        </Box>
      );
    })}
  </Box>
);

export default SourceList;
