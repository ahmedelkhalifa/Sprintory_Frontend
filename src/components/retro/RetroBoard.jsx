import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert, Box, Button, IconButton, Link, Snackbar, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import ConfirmDialog from "../general/ConfirmDialog";
import RetroActionDialog from "./RetroActionDialog";
import RetroActions from "./RetroActions";
import RetroColumn from "./RetroColumn";
import RetroHeader from "./RetroHeader";
import { useRetroBoard } from "./useRetroBoard";
import { useLatched } from "../../hooks/useLatched";
import { RETRO_COLUMNS } from "../../constants/retro";
import { actionCreatedText, columnItems, retroPath } from "../../utils/retro";
import { HEADER_HEIGHT } from "../../theme/layout";
import { revealChildren } from "../../theme/motion";

// the three columns stack below the first width, and the actions go beside them from the second one on. By the page's
// own width, not the screen's, because the sidebar can take 240px of it
const COLUMNS = "@container (min-width: 720px)";
const BESIDE = "@container (min-width: 1080px)";

const layoutSx = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: 5,
  alignItems: "start",
  [BESIDE]: { gridTemplateColumns: "minmax(0, 1fr) clamp(260px, 22cqi, 320px)" },
};

const columnsSx = {
  gridColumn: 1,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: 3,
  rowGap: 3,
  alignItems: "start",
  [COLUMNS]: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
};

// under the cards the two lists share a row; beside them they stay in view while a long board scrolls
const actionsSx = {
  mt: 4,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: 3,
  rowGap: 3,
  alignItems: "start",
  [COLUMNS]: { gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" },
  [BESIDE]: {
    gridColumn: 2,
    gridTemplateColumns: "minmax(0, 1fr)",
    mt: 0,
    // room for the focus rings, which a scrolling box would cut off
    mx: -0.5,
    px: 0.5,
    position: "sticky",
    top: HEADER_HEIGHT + 16,
    maxHeight: `calc(100dvh - ${HEADER_HEIGHT + 32}px)`,
    overflowY: "auto",
    scrollbarWidth: "thin",
  },
};

// the order of the cards as two quiet words, the chosen one on gray
const orderSx = {
  ml: "auto",
  gap: 0.5,
  "& .MuiToggleButton-root": {
    m: 0,
    px: 1.25,
    py: 0.5,
    border: 0,
    borderRadius: 1.5,
    fontSize: 13,
    lineHeight: 1.5,
    fontWeight: 500,
    textTransform: "none",
    color: "text.secondary",
    "&.Mui-selected": { color: "text.primary" },
  },
};

// the caller's votes as pips (filled = still to give) plus the count, which is what screen readers hear
const VotesLeft = ({ left, total }) => (
  <Box role="status" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
    <Box aria-hidden="true" sx={{ display: "flex", gap: 0.5 }}>
      {Array.from({ length: total }, (_, index) => (
        <Box
          key={index}
          sx={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            bgcolor: index < left ? "primary.main" : "action.selected",
          }}
        />
      ))}
    </Box>
    <Typography variant="body2" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
      <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
        {left}
      </Box>{" "}
      of {total} {total === 1 ? "vote" : "votes"} left
    </Typography>
  </Box>
);

// The loaded retro: how the sprint ended, the three columns with their cards and, beside them, the actions with what the
// retro before it left unfinished. It keeps the retro from here on (useRetroBoard), so a saved card shows without loading the page again.
const RetroBoard = ({ loaded, workspace, project }) => {
  const { retro, addItem, editItem, deleteItem, toggleVote, createAction, close, reload } = useRetroBoard(loaded);
  const [byVotes, setByVotes] = useState(false);
  const [deleting, setDeleting] = useState(null); // the card being deleted
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const shownDeleting = useLatched(deleting);
  const [refreshing, setRefreshing] = useState(false);
  const [askClose, setAskClose] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
  // someone else closed it meanwhile: there's nothing left to confirm
  const closeOpen = askClose && retro.canManage;
  const shownClose = useLatched(closeOpen || null);
  const [making, setMaking] = useState(null); // the action being made: { item: its card or null, openedAt }
  const shownMaking = useLatched(making);
  // at the bottom of the page: what it's about may be gone (a vote's card) or out of sight (a new action)
  const [notice, setNotice] = useState(null); // { severity, text }
  const shownNotice = useLatched(notice);

  const askDelete = (item) => {
    setRemoveError("");
    setDeleting(item);
  };

  const confirmDelete = async () => {
    setRemoving(true);
    const failure = await deleteItem(deleting.id);
    setRemoving(false);
    if (failure) setRemoveError(failure);
    else setDeleting(null);
  };

  const refresh = async () => {
    setRefreshing(true);
    const failure = await reload();
    setRefreshing(false);
    if (failure) setNotice({ severity: "error", text: failure });
  };

  const openClose = () => {
    setCloseError("");
    setAskClose(true);
  };

  const confirmClose = async () => {
    setClosing(true);
    const failure = await close();
    setClosing(false);
    if (failure) {
      setCloseError(failure);
    } else {
      setAskClose(false);
      setNotice({ severity: "success", text: "The retrospective is closed." });
    }
  };

  const vote = async (item) => {
    const failure = await toggleVote(item);
    if (failure) setNotice({ severity: "error", text: failure });
  };

  const startAction = (item) => setMaking({ item, openedAt: Date.now() });

  const handleCreated = (action) => {
    setMaking(null);
    setNotice({ severity: "success", text: actionCreatedText(action) });
  };

  const previous = retro.previousActions;
  // with one card there's nothing to order
  const sortable = retro.items.length > 1;

  return (
    <>
      <Stack spacing={2.5} sx={revealChildren(0)}>
        <RetroHeader
          retro={retro}
          workspace={workspace}
          project={project}
          actions={
            <>
              {/* the page also reloads on its own every RETRO_POLL_MS; this is for right now */}
              <Tooltip title="Refresh">
                <IconButton size="small" aria-label="Refresh" loading={refreshing} onClick={refresh}>
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {retro.canManage && (
                <Button variant="outlined" size="small" onClick={openClose}>
                  Close retro
                </Button>
              )}
            </>
          }
        />
        {/* the cards and, where there's room for a fourth column, what comes out of them */}
        <Box sx={{ containerType: "inline-size" }}>
          <Box sx={layoutSx}>
            {(sortable || retro.canContribute) && (
              <Box
                sx={{
                  gridColumn: 1,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  columnGap: 2,
                  rowGap: 1,
                  minHeight: 30,
                  mb: 0.5,
                }}
              >
                {retro.canContribute && <VotesLeft left={retro.votesLeft} total={retro.votesPerMember} />}
                {sortable && (
                  <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={byVotes ? "votes" : "oldest"}
                    onChange={(_, next) => next && setByVotes(next === "votes")}
                    aria-label="Order the cards"
                    sx={orderSx}
                  >
                    <ToggleButton value="oldest">Oldest first</ToggleButton>
                    <ToggleButton value="votes">Most votes</ToggleButton>
                  </ToggleButtonGroup>
                )}
              </Box>
            )}
            <Box sx={columnsSx}>
              {RETRO_COLUMNS.map(({ value, label, question }) => (
                <RetroColumn
                  key={value}
                  label={label}
                  question={question}
                  items={columnItems(retro.items, value, { byVotes })}
                  retro={retro}
                  workspace={workspace}
                  project={project}
                  onAdd={(body) => addItem(value, body)}
                  onEdit={editItem}
                  onDelete={askDelete}
                  onVote={vote}
                  onMakeAction={startAction}
                />
              ))}
            </Box>
            <Box sx={actionsSx}>
              <RetroActions
                title="Actions"
                actions={retro.actions}
                workspace={workspace}
                project={project}
                action={
                  retro.canManage &&
                  retro.actions.length > 0 && (
                    <Tooltip title="Create action">
                      <IconButton size="small" aria-label="Create action" onClick={() => startAction(null)}>
                        <AddIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )
                }
                empty={
                  <>
                    <Typography variant="body2" sx={{ color: "text.secondary", maxWidth: "60ch" }}>
                      {retro.canManage
                        ? "What the team agrees to change. Each action is a task in the Backlog or a planned sprint."
                        : retro.closedAt
                          ? "No actions"
                          : "No actions yet"}
                    </Typography>
                    {retro.canManage && (
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={() => startAction(null)}
                        sx={{ mt: 1.5 }}
                      >
                        Create action
                      </Button>
                    )}
                  </>
                }
              />
              {previous && (
                <RetroActions
                  title={`Still open from ${previous.sprintName}`}
                  actions={previous.actions}
                  workspace={workspace}
                  project={project}
                  action={
                    <Link
                      component={RouterLink}
                      to={retroPath(workspace, project, previous.retroId)}
                      variant="body2"
                      underline="hover"
                      aria-label={`Open retro: ${previous.sprintName}`}
                      sx={{ flexShrink: 0 }}
                    >
                      Open retro
                    </Link>
                  }
                />
              )}
            </Box>
          </Box>
        </Box>
      </Stack>

      {shownDeleting && (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Delete this card?"
          message="Its votes will be returned."
          confirmLabel="Delete card"
          tone="danger"
          loading={removing}
          error={removeError}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
      {shownClose && (
        <ConfirmDialog
          open={closeOpen}
          title="Close this retrospective?"
          message="Closing freezes cards, votes and actions, and it can't be opened again. The action tasks go on as normal."
          confirmLabel="Close retro"
          tone="warning"
          loading={closing}
          error={closeError}
          onConfirm={confirmClose}
          onClose={() => setAskClose(false)}
        />
      )}
      {shownMaking && (
        <RetroActionDialog
          // every time it opens it starts fresh, also right after it closed
          key={shownMaking.openedAt}
          open={Boolean(making)}
          retro={retro}
          item={shownMaking.item}
          project={project}
          onCreate={createAction}
          onCreated={handleCreated}
          onClose={() => setMaking(null)}
        />
      )}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={shownNotice?.severity ?? "success"}
          variant="filled"
          onClose={() => setNotice(null)}
          sx={{ width: "100%" }}
        >
          {shownNotice?.text}
        </Alert>
      </Snackbar>
    </>
  );
};

export default RetroBoard;
