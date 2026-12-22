import { useRef } from "react";
import Fade from "@mui/material/Fade";
import { EASE_OUT, SPRING, prefersReducedMotion } from "../../../theme/motion";

// the way back is quicker than the way out, fast at first and settling on the button
const EXIT_MS = 220;
const EXIT_EASING = "cubic-bezier(0.3, 0, 0.2, 1)";
// the transition ends (and the panel hides) once the motion is done
const TIMEOUT = { enter: SPRING.duration, exit: EXIT_MS + 20 };

const paperOf = (node) => node.querySelector(".MuiDialog-paper");

const visibleRect = (element) => {
  if (!element?.isConnected) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? rect : null;
};

// where the card has to be to sit small on the button: scaled evenly to the button's width (never squashed), its
// bottom-right corner on the button's (the transform's origin)
const onButton = (button, card) => {
  const a = visibleRect(button);
  const b = card?.getBoundingClientRect();
  if (!a || !b?.width) return null;
  const scale = Math.min(0.6, Math.max(0.15, a.width / b.width));
  return `translate(${a.right - b.right}px, ${a.bottom - b.bottom}px) scale(${scale})`;
};

// The Ask Rin panel's transition (the Dialog's `slots.transition`), like opening an app on iOS: the card starts as a
// small copy of itself on the button (evenly scaled, its bottom-right corner on the button's) and grows to its place
// on the theme's spring while it fades in, and the button grows a little and fades out at the same moment, so the
// pill turns into the card. Closing is the same backwards, quicker, and the button comes back. Only transform and
// opacity, so it runs on the GPU. `anchor` is a ref to the button. No button on screen, or reduced motion: the
// container's plain fade.
const MorphFromButton = ({ anchor, onEnter, onExit, onExited, ref, ...props }) => {
  const motion = useRef([]);
  // the button's way back in, kept apart from the card's motion: it ends with the transition at the latest
  const buttonReturn = useRef(null);
  const stop = () => {
    motion.current.forEach((animation) => animation.cancel());
    motion.current = [];
  };
  // decided when it opens: the button can be gone by the time it closes (a page that hides it)
  const zooming = useRef(false);

  const enter = (node, isAppearing) => {
    onEnter?.(node, isAppearing);
    stop();
    const card = paperOf(node);
    const button = anchor?.current;
    const from = prefersReducedMotion() ? null : onButton(button, card);
    zooming.current = Boolean(from);
    if (!from) return;
    // Fade has just set its opacity transition; the card fades itself instead
    node.style.transition = "none";
    motion.current = [
      card.animate([{ transform: from, transformOrigin: "100% 100%" }, { transform: "none", transformOrigin: "100% 100%" }], {
        duration: SPRING.duration,
        easing: SPRING.easing,
      }),
      card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: EASE_OUT }),
      // the pill grows into the card and is gone under it; held while the panel is open
      button.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.12)" }], {
        duration: 160,
        easing: EASE_OUT,
        fill: "forwards",
      }),
    ];
  };

  const exit = (node) => {
    onExit?.(node);
    const card = paperOf(node);
    const button = anchor?.current;
    // from wherever the card is now (it may still be growing)
    const current = card ? getComputedStyle(card).transform : "none";
    stop();
    const to = zooming.current && !prefersReducedMotion() ? onButton(button, card) : null;
    zooming.current = Boolean(to);
    if (!to) return;
    // fully there while it shrinks, then gone
    node.style.transition = `opacity ${EXIT_MS}ms steps(1, end)`;
    // back over the last part of the card's way in; done before the transition ends
    const back = button.animate([{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "none" }], {
      duration: 140,
      delay: EXIT_MS - 140,
      easing: EASE_OUT,
      fill: "backwards",
    });
    // once it's back, the button's own styles (hover, press) take over again
    back.onfinish = () => back.cancel();
    buttonReturn.current = back;
    motion.current = [
      card.animate(
        [
          { transform: current === "none" ? "none" : current, transformOrigin: "100% 100%" },
          { transform: to, transformOrigin: "100% 100%" },
        ],
        { duration: EXIT_MS, easing: EXIT_EASING, fill: "forwards" },
      ),
      card.animate([{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], {
        duration: EXIT_MS,
        easing: "linear",
        fill: "forwards",
      }),
    ];
  };

  // closed and hidden: drop the held end state, so the next opening starts clean, and make sure the button is back
  // (its return has finished by now; a paused timeline, a background tab, mustn't leave it invisible)
  const exited = (node) => {
    stop();
    buttonReturn.current?.cancel();
    buttonReturn.current = null;
    onExited?.(node);
  };

  return <Fade ref={ref} {...props} timeout={TIMEOUT} onEnter={enter} onExit={exit} onExited={exited} />;
};

export default MorphFromButton;
