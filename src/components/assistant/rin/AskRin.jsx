import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Box, ButtonBase, Dialog, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import RinMark from "./RinMark";
import RinPanelChat from "./RinPanelChat";
import MorphFromButton from "./MorphFromButton";
import { listProjects } from "../../../api/projectsApi";
import { useWorkspaces } from "../../../context/WorkspaceContext";
import { useAsync } from "../../../hooks/useAsync";
import { HEADER_HEIGHT } from "../../../theme/layout";
import { hoverTransition, pressable } from "../../../theme/motion";
import { RIN_NAME } from "../../../utils/assistantChat";
import { RIN_PROJECT_KEY, hidesAskRin, rinPanelProject, rinProjectsFromPages, urlProjectIdOf } from "../../../utils/rin";

const PAGE_SIZE = 100;
const GAP = { xs: 16, sm: 24 };
const BUTTON_HEIGHT = 44;

// every page of the workspace's projects, then only those whose assistant the caller can open
const loadRinProjects = async (workspaceId, signal) => {
  const pages = [];
  let page = 0;
  let totalPages;
  do {
    const result = await listProjects(workspaceId, { page, size: PAGE_SIZE }, signal);
    pages.push(result);
    totalPages = Math.max(1, Number(result.totalPages) || 1);
    page += 1;
  } while (page < totalPages);
  return rinProjectsFromPages(pages);
};

const readLastProject = () => {
  try {
    return localStorage.getItem(RIN_PROJECT_KEY);
  } catch {
    return null;
  }
};
const saveLastProject = (id) => {
  try {
    localStorage.setItem(RIN_PROJECT_KEY, String(id));
  } catch {
    // private mode: it just isn't remembered
  }
};

// The shell's "Ask Rin": a floating pill in the bottom-right corner of every workspace page that opens a chat panel with
// Rin: the panel takes the button's corner and zooms out of it like an app opening on iOS while the button fades
// (MorphFromButton), and back into it on close. The panel doesn't block the page: it has no backdrop, the page still scrolls and takes clicks, Escape or Close
// puts it away. It talks about the project in the url, else the
// one picked in it (the last one is remembered). Once opened it stays mounted, so an answer still arrives while it's
// closed: the button's mark looks around meanwhile and shows a dot when the answer is there. Not on Rin's own page or the
// chats, and not for someone who sees no project's assistant.
const AskRin = () => {
  const { current: workspace } = useWorkspaces();
  const { pathname } = useLocation();
  const phone = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const projectsState = useAsync((signal) => loadRinProjects(workspace.id, signal), [workspace?.id], {
    enabled: Boolean(workspace),
    fallback: "",
  });
  const projects = projectsState.data ?? [];
  const urlProjectId = urlProjectIdOf(pathname);
  const [picked, setPicked] = useState(null);
  const [lastUsedId, setLastUsedId] = useState(readLastProject);
  const project = rinPanelProject({ projects, urlProjectId, picked, lastUsedId });

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(false);
  // the open conversation of each project, kept while the panel is closed or shows another project
  const [conversations, setConversations] = useState({});
  const openRef = useRef(open);
  useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);
  const wasBusy = useRef(false);
  // where the panel grows from and folds back into
  const buttonRef = useRef(null);

  const onBusyChange = useCallback((value) => {
    // an answer that came in while the panel was closed
    if (wasBusy.current && !value && !openRef.current) setUnread(true);
    wasBusy.current = value;
    setBusy(value);
  }, []);
  const projectKey = project ? String(project.id) : "";
  const onSelectConversation = useCallback(
    (id) => setConversations((prev) => ({ ...prev, [projectKey]: id })),
    [projectKey],
  );

  const hidden = !workspace || !project || hidesAskRin(pathname);
  if (hidden && !busy) return null;

  const show = () => {
    setOpen(true);
    setMounted(true);
    setUnread(false);
  };
  const pick = (next) => {
    setPicked({ id: next.id, url: urlProjectId });
    setLastUsedId(String(next.id));
    saveLastProject(next.id);
  };

  return (
    <>
      {!hidden && (
        <ButtonBase
          ref={buttonRef}
          onClick={() => (open ? setOpen(false) : show())}
          aria-label={unread ? `${RIN_NAME} has answered` : `Ask ${RIN_NAME}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          sx={(theme) => ({
            position: "fixed",
            right: GAP,
            bottom: GAP,
            zIndex: theme.zIndex.speedDial,
            height: BUTTON_HEIGHT,
            gap: 1,
            pl: "7px",
            pr: { xs: "7px", sm: 2 },
            borderRadius: 999,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            color: "text.primary",
            // it floats over the page, so it always has a shadow
            boxShadow: theme.depth.soft,
            ...pressable(0.96, hoverTransition("border-color", "box-shadow")),
            "@media (hover: hover)": {
              "&:hover": { borderColor: alpha(theme.palette.primary.main, 0.5), boxShadow: theme.shadows[8] },
            },
            "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
          })}
        >
          <Box sx={{ position: "relative", display: "flex" }}>
            <RinMark size={30} thinking={busy} />
            {unread && (
              <Box
                aria-hidden
                sx={{
                  position: "absolute",
                  top: -1,
                  right: -1,
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  bgcolor: "primary.main",
                  border: 2,
                  borderColor: "background.paper",
                }}
              />
            )}
          </Box>
          <Typography component="span" variant="subtitle1" sx={{ display: { xs: "none", sm: "inline" } }}>
            Ask {RIN_NAME}
          </Typography>
        </ButtonBase>
      )}

      {mounted && project && (
        <Dialog
          open={open && !hidden}
          onClose={() => setOpen(false)}
          keepMounted
          hideBackdrop
          disableScrollLock
          disableEnforceFocus
          fullScreen={phone}
          slots={{ transition: MorphFromButton }}
          aria-labelledby="rin-panel-title"
          sx={{
            // the page under it stays usable: only the panel takes the pointer
            pointerEvents: "none",
            "& .MuiDialog-container": { alignItems: "flex-end", justifyContent: "flex-end" },
          }}
          slotProps={{
            transition: { anchor: buttonRef },
            paper: {
              "aria-modal": false,
              sx: {
                pointerEvents: "auto",
                overflow: "hidden",
                ...(!phone && {
                  // the button's corner: the panel covers it while open
                  m: 0,
                  mr: `${GAP.sm}px`,
                  mb: `${GAP.sm}px`,
                  width: 400,
                  maxWidth: `calc(100vw - ${GAP.sm * 2}px)`,
                  height: `min(640px, calc(100dvh - ${HEADER_HEIGHT + GAP.sm * 2}px))`,
                  maxHeight: "none",
                  border: 1,
                  borderColor: "divider",
                }),
              },
            },
          }}
        >
          <RinPanelChat
            key={project.id}
            workspace={workspace}
            project={project}
            projects={projects}
            onPickProject={pick}
            conversationId={conversations[projectKey] ?? null}
            onSelectConversation={onSelectConversation}
            onBusyChange={onBusyChange}
            onClose={() => setOpen(false)}
            fullScreen={phone}
          />
        </Dialog>
      )}
    </>
  );
};

export default AskRin;
