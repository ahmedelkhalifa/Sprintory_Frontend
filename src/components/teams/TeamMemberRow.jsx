import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import PersonRemoveOutlinedIcon from "@mui/icons-material/PersonRemoveOutlined";
import UserAvatar from "../general/UserAvatar";
import { memberLabel } from "../../utils/people";
import { hoverTransition, pressable } from "../../theme/motion";

// from here the email has its own column; narrower, it goes under the name
const WIDE = "@container (min-width: 520px)";

// One person of the open team. `onRemove` only for who manages teams: its button shows on hover, always on touch screens.
const TeamMemberRow = ({ member, isYou, onRemove }) => {
  const label = memberLabel(member);
  // someone without a name already shows their email
  const email = label === member.email ? "" : member.email;
  const removeColumn = onRemove ? " 28px" : "";

  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        gridTemplateColumns: `32px minmax(0, 1fr)${removeColumn}`,
        alignItems: "center",
        columnGap: 1.5,
        minHeight: 60,
        borderBottom: 1,
        borderColor: "divider",
        [WIDE]: { minHeight: 48, gridTemplateColumns: `32px minmax(0, 1fr) minmax(0, 1fr)${removeColumn}` },
        "@media (hover: hover)": {
          "& .remove-member": { opacity: 0 },
          "&:hover .remove-member, & .remove-member:focus-visible": { opacity: 1 },
        },
      }}
    >
      <UserAvatar user={member} size={32} />
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: 500 }}>
          {label}
          {isYou && (
            <Typography component="span" sx={{ color: "text.secondary" }}>
              {" "}
              (you)
            </Typography>
          )}
        </Typography>
        {email && (
          <Typography variant="body2" noWrap sx={{ color: "text.secondary", [WIDE]: { display: "none" } }}>
            {email}
          </Typography>
        )}
      </Box>
      <Typography variant="body2" noWrap sx={{ display: "none", color: "text.secondary", [WIDE]: { display: "block" } }}>
        {email}
      </Typography>
      {onRemove && (
        <Tooltip title="Remove from team">
          <IconButton
            className="remove-member"
            aria-label={`Remove ${label}`}
            onClick={() => onRemove(member)}
            sx={{
              width: 28,
              height: 28,
              p: 0,
              color: "text.secondary",
              ...pressable(0.92, hoverTransition("background-color", "color", "opacity")),
            }}
          >
            <PersonRemoveOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
};

export default TeamMemberRow;
