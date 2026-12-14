import { Link as RouterLink } from "react-router-dom";
import { Box, ButtonBase, Typography } from "@mui/material";
import { hoverTransition, pressable } from "../../theme/motion";

// The Teams page's list: each team's name and how many people are in it, the open one like the Settings tab's section
// menu. Each is a link (?team=<id>); `replace` keeps switching between them out of the browser's history.
// `sizes` from useTeamSizes: a count shows once it's there.
const TeamList = ({ teams, sizes, openId, replace }) => (
  // on a phone, where nothing is selected, the names line up with the page's edge
  <Box component="ul" sx={{ my: 0, mx: { xs: -1.5, md: 0 }, p: 0, listStyle: "none", display: "grid", gap: 0.5 }}>
    {teams.map((team) => {
      const selected = team.id === openId;
      const size = sizes[team.id];
      return (
        <Box component="li" key={team.id} sx={{ minWidth: 0 }}>
          <ButtonBase
            component={RouterLink}
            to={{ search: `?team=${team.id}` }}
            replace={replace}
            aria-current={selected ? "true" : undefined}
            sx={{
              width: "100%",
              justifyContent: "space-between",
              gap: 1.5,
              px: 1.5,
              // a finger needs more room than a mouse
              minHeight: { xs: 44, md: 36 },
              borderRadius: 1.5,
              textAlign: "left",
              color: selected ? "navActive.text" : "text.primary",
              bgcolor: selected ? "navActive.background" : "transparent",
              ...pressable(0.98, hoverTransition("background-color", "color")),
              "@media (hover: hover)": { "&:hover": { bgcolor: selected ? "navActive.hover" : "action.hover" } },
              "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
            }}
          >
            <Typography component="span" noWrap sx={{ fontWeight: selected ? 600 : 500 }}>
              {team.name}
            </Typography>
            {size !== undefined && (
              <Typography
                component="span"
                variant="body2"
                sx={{ color: selected ? "inherit" : "text.secondary", fontVariantNumeric: "tabular-nums" }}
              >
                {size}
              </Typography>
            )}
          </ButtonBase>
        </Box>
      );
    })}
  </Box>
);

export default TeamList;
