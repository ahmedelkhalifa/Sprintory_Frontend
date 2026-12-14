import { useRef, useState } from "react";
import Fade from "@mui/material/Fade";
import { DIALOG_EXIT_MS, EASE_IN_OUT, EASE_OUT, SPRING, prefersReducedMotion, recentTrigger } from "./motion";

// where the paper has to be, as a transform, to sit small on top of the button
const towards = (rect, box) => {
  const dx = rect.left + rect.width / 2 - (box.left + box.width / 2);
  const dy = rect.top + rect.height / 2 - (box.top + box.height / 2);
  const scale = Math.min(0.5, Math.max(0.25, rect.width / box.width));
  return `translate(${dx}px, ${dy}px) scale(${scale})`;
};

const paperOf = (node) => node.querySelector(".MuiDialog-paper");

// the button's box, if it is still on screen (a closed menu's item, a row's hidden action or a removed row has
// none: a dialog sent there would fly into the page's corner)
const visibleRect = (element) => {
  if (!element?.isConnected) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
};

// the container's fade: quick on the way in, so the paper is already visible while it grows out of the button;
// an even fade on the way out, so the paper is seen going back into the button (or settling out) as it fades
const FADE_EASING = { enter: EASE_OUT, exit: EASE_IN_OUT };
// the paper's way back: fast at first, so the move reads before the fade takes it
const EXIT_EASING = "cubic-bezier(0.3, 0, 0.2, 1)";

// A dialog's transition (the theme's MuiDialog slot): the container fades (MUI's Fade, which also keeps the
// timing and focus handling), the paper grows out of the button that was just clicked, like iOS / macOS, and
// goes back into it on close (a menu item is gone by then: the button that opened the menu). Opened from the
// keyboard or on its own, it only settles in from 96% (and out to it). Reduced motion: the fade alone.
const ZoomFromTrigger = ({ onEnter, onExit, ref, ...props }) => {
  const trigger = useRef(null); // the buttons it came out of, so it can go back in: { element, opener }
  const motion = useRef(null);
  // The click that opened it, read when the dialog starts to mount, not when its transition starts: the first
  // time a dialog opens (a cold page, a big form, development mode) mounting it can take longer than a click
  // stays fresh, and then it would neither grow out of the button nor go back into it.
  const [openedBy] = useState(recentTrigger);
  const firstEnter = useRef(true);

  const enter = (node, isAppearing) => {
    onEnter?.(node, isAppearing);
    const paper = paperOf(node);
    const clicked = recentTrigger() ?? (firstEnter.current ? openedBy : null);
    firstEnter.current = false;
    trigger.current = clicked ? { element: clicked.element, opener: clicked.opener } : null;
    // reopened while still closing: drop the close, which holds the paper small at the button
    motion.current?.cancel();
    motion.current = null;
    if (!paper || prefersReducedMotion()) return;
    const box = paper.getBoundingClientRect();
    const rect = visibleRect(trigger.current?.element) ?? visibleRect(trigger.current?.opener);
    const from = rect && box.width > 0 ? towards(rect, box) : "scale(0.96)";
    const timing = rect ? { duration: SPRING.duration, easing: SPRING.easing } : { duration: 200, easing: EASE_OUT };
    motion.current = paper.animate([{ transform: from }, { transform: "none" }], timing);
  };

  const exit = (node) => {
    onExit?.(node);
    const paper = paperOf(node);
    if (!paper || prefersReducedMotion()) return;
    // start from where it is on screen (it may still be growing), not from where it was going
    const current = getComputedStyle(paper).transform;
    motion.current?.cancel();
    const box = paper.getBoundingClientRect();
    const rect = visibleRect(trigger.current?.element) ?? visibleRect(trigger.current?.opener);
    const to = rect && box.width > 0 ? towards(rect, box) : "scale(0.96)";
    motion.current = paper.animate([{ transform: current === "none" ? "none" : current }, { transform: to }], {
      duration: DIALOG_EXIT_MS,
      easing: rect ? EXIT_EASING : EASE_OUT,
      fill: "forwards",
    });
  };

  return <Fade ref={ref} {...props} easing={FADE_EASING} onEnter={enter} onExit={exit} />;
};

export default ZoomFromTrigger;
