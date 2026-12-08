import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box, Button, Divider, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Tooltip, Typography,
} from "@mui/material";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EventNoteOutlinedIcon from "@mui/icons-material/EventNoteOutlined";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import RefreshIcon from "@mui/icons-material/Refresh";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import { alpha } from "@mui/material/styles";
import ClampedContent from "../general/ClampedContent";
import UserAvatar from "../general/UserAvatar";
import { RETRO_STATUS } from "../../constants/retro";
import { formatDate, formatDateRange } from "../../utils/format";
import { retroOutcome } from "../../utils/retro";
import { sprintPath } from "../../utils/sprint";

// about three lines of the 13px body text, then "Show the full note"
const NOTE_HEIGHT = 60;

// the header's buttons share one height
const CONTROL = 32;

// Refresh: a square button with a hairline border (the "⋮" next to it has none)
const SQUARE_SX = {
  width: CONTROL,
  height: CONTROL,
  border: 1,
  borderColor: "divider",
  bgcolor: "background.paper",
  "&:hover": { bgcolor: "action.hover" },
};

// each outcome's icon, before its label
const OUTCOME_ICONS = {
  YES: <CheckRoundedIcon aria-hidden />,
  PARTIALLY: <RemoveRoundedIcon aria-hidden />,
  NO: <CloseRoundedIcon aria-hidden />,
  CANCELLED: <BlockRoundedIcon aria-hidden />,
};

// read a palette color from its path, e.g. "success.main" -> theme.palette.success.main
const paletteColor = (theme, path) => path.split(".").reduce((value, key) => value?.[key], theme.palette);

// A rounded label in one theme color on a light tint of it: the retro's "● Open" and the sprint's "✓ Goal achieved".
// `icon` is an element (or none), shown before the label in the same color.
const Pill = ({ tone, icon, children }) => (
  <Box
    component="span"
    sx={(theme) => ({
      display: "inline-flex",
      alignItems: "center",
      gap: 0.75,
      height: 24,
      px: 1.25,
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 600,
      whiteSpace: "nowrap",
      color: tone,
      bgcolor: alpha(paletteColor(theme, tone), 0.12),
      "& .MuiSvgIcon-root": { fontSize: 16, mx: -0.25 },
    })}
  >
    {icon}
    {children}
  </Box>
);

// the status pill's dot, in the pill's color
const Dot = () => <Box component="span" aria-hidden sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "currentColor" }} />;

// "Opened Dec 6, 2026 by Damir Gabaidullin" with their avatar (just the day for a deleted user)
const PersonEvent = ({ verb, date, person }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
    {person && <UserAvatar user={{ userId: person.id, firstName: person.name }} size={20} />}
    <span>
      {verb} {formatDate(date)}
      {person && (
        <>
          {" by "}
          <Box component="strong" sx={{ color: "text.primary", fontWeight: 600 }}>
            {person.name}
          </Box>
        </>
      )}
    </span>
  </Box>
);

// the "⋮" menu: the sprint's own page and the page's link
const RetroMenu = ({ sprintUrl, onCopyLink }) => {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);

  return (
    <>
      <Tooltip title="More actions">
        <IconButton
          size="small"
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={Boolean(anchor)}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ width: CONTROL, height: CONTROL }}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 200 } } }}
      >
        <MenuItem component={RouterLink} to={sprintUrl} onClick={close}>
          <ListItemIcon>
            <EventNoteOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>View sprint</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            close();
            onCopyLink();
          }}
        >
          <ListItemIcon>
            <LinkRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Copy link</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

// The top of a retro's page: its title and status, the sprint's dates and who opened (and closed) the retro, its
// buttons on the right, then a recap of how the sprint ended (the goal beside the outcome and the Scrum Master's note,
// or why it was cancelled), so the team remembers what it's talking about. `onClose` is null for people who can't
// close it (and once it's closed).
const RetroHeader = ({ retro, workspace, project, refreshing, onRefresh, onClose, onCopyLink }) => {
  const { sprint } = retro;
  const status = RETRO_STATUS[retro.status] ?? RETRO_STATUS.OPEN;
  const cancelled = sprint.status === "CANCELLED";
  const outcome = retroOutcome(sprint);
  const note = cancelled ? sprint.cancelReason : sprint.goalNote;
  const dates = formatDateRange(sprint.startDate, sprint.endDate);
  const padding = { px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 } };

  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { sm: "flex-start" },
          justifyContent: "space-between",
          gap: 2,
          ...padding,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.5 }}>
            <Typography variant="h5" component="h2" sx={{ overflowWrap: "anywhere" }}>
              {retro.title}
            </Typography>
            <Pill tone={status.tone} icon={<Dot />}>
              {status.label}
            </Pill>
          </Box>
          <Typography
            variant="body2"
            color="text.secondary"
            component="div"
            sx={{ mt: 1, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2.5, rowGap: 0.75 }}
          >
            {dates && (
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                <CalendarTodayOutlinedIcon aria-hidden sx={{ fontSize: 16 }} />
                {dates}
              </Box>
            )}
            <PersonEvent verb="Opened" date={retro.createdAt} person={retro.createdBy} />
            {retro.closedAt && <PersonEvent verb="Closed" date={retro.closedAt} person={retro.closedBy} />}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
          {/* the page also reloads on its own every RETRO_POLL_MS; this is for right now */}
          <Tooltip title="Refresh">
            <IconButton size="small" aria-label="Refresh" loading={refreshing} onClick={onRefresh} sx={SQUARE_SX}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {onClose && (
            <Button variant="contained" onClick={onClose} sx={{ height: CONTROL, whiteSpace: "nowrap" }}>
              Close retrospective
            </Button>
          )}
          <RetroMenu sprintUrl={sprintPath(workspace, project, sprint.id)} onCopyLink={onCopyLink} />
        </Box>
      </Box>

      <Divider />

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
        <Box sx={{ minWidth: 0, ...padding }}>
          <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: "block" }}>
            Sprint goal
          </Typography>
          <Typography
            variant="body2"
            sx={{ mt: 0.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: sprint.goal ? "text.primary" : "text.secondary" }}
          >
            {sprint.goal || "No goal set."}
          </Typography>
        </Box>

        {/* a line between the two: beside on wide screens, above on phones */}
        <Box
          sx={{ minWidth: 0, ...padding, borderTop: { xs: 1, md: 0 }, borderLeft: { xs: 0, md: 1 }, borderColor: "divider" }}
        >
          {/* the label with the outcome beside it */}
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
            <Typography variant="overline" component="h3" color="text.secondary">
              Outcome
            </Typography>
            {outcome && (
              <Pill tone={outcome.tone} icon={OUTCOME_ICONS[outcome.value]}>
                {outcome.label}
              </Pill>
            )}
          </Box>
          <Box sx={{ mt: 0.5 }}>
            <ClampedContent maxHeight={NOTE_HEIGHT} moreLabel="Show the full note" lessLabel="Show less">
              <Typography
                variant="body2"
                sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: note ? "text.primary" : "text.secondary" }}
              >
                {note || (cancelled ? "No reason recorded." : outcome ? "No note." : "Not recorded.")}
              </Typography>
            </ClampedContent>
          </Box>
        </Box>
      </Box>
    </Paper>
  );
};

export default RetroHeader;
