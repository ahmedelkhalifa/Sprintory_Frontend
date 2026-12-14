import { alpha, keyframes } from "@mui/material/styles";
import { SHELL_EASE } from "./layout";

// Shared motion values (Apple-style springs, translated to CSS easings) and the click tracker that lets a
// dialog grow out of the button that opened it. Only transform and opacity are ever animated.

// a spring's curve as CSS linear() points: `response` is how fast it gets there (s), `damping` 1 = no bounce.
// Computed once; browsers without linear() get the iOS drawer curve instead.
const springCurve = ({ response, damping, duration }) => {
  const omega = (2 * Math.PI) / response;
  const position = (t) => {
    if (damping >= 1) return 1 - (1 + omega * t) * Math.exp(-omega * t);
    const root = Math.sqrt(1 - damping * damping);
    const decay = Math.exp(-damping * omega * t);
    return 1 - decay * (Math.cos(omega * root * t) + (damping / root) * Math.sin(omega * root * t));
  };
  const steps = 40;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : position((i / steps) * duration)));
  return `linear(${points.map((p) => Number(p.toFixed(4))).join(", ")})`;
};

const supportsLinear = typeof CSS !== "undefined" && CSS.supports?.("transition-timing-function", "linear(0, 1)");
const FALLBACK = "cubic-bezier(0.32, 0.72, 0, 1)";

// no bounce: dialogs, drawers, anything the interface moves on its own (duration is how long it plays, ms)
export const SPRING = { easing: supportsLinear ? springCurve({ response: 0.35, damping: 1, duration: 0.4 }) : FALLBACK, duration: 400 };
export const EASE_OUT = SHELL_EASE;
// for something going back where it came from: eases in and out, so it neither lingers nor slams
export const EASE_IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";

// how long a dialog takes to close (its fade and its way back into the button)
export const DIALOG_EXIT_MS = 220;
// how long a drawer takes to slide back out (useLatched's default keeps it mounted long enough)
export const SHEET_EXIT_MS = DIALOG_EXIT_MS;
// how long a snackbar takes to leave (it arrives on SPRING)
export const SNACKBAR_EXIT_MS = 150;

// How hover / selection colors change, the same everywhere: `hoverTransition("border-color", "background-color")`
// for an sx `transition` (backgrounds, borders, text, a revealed control's opacity).
export const HOVER_MS = 150;
export const hoverTransition = (...properties) => properties.map((p) => `${p} ${HOVER_MS}ms ease`).join(", ");

// a press lets go quickly and without a bounce (the bouncy spring is for drops only)
const PRESS_RELEASE = {
  easing: supportsLinear ? springCurve({ response: 0.2, damping: 1, duration: 0.25 }) : EASE_OUT,
  duration: 250,
};
const PRESS_IN = `transform 80ms ${EASE_OUT}`;
const PRESS_OUT = `transform ${PRESS_RELEASE.duration}ms ${PRESS_RELEASE.easing}`;

// Press feedback for anything clickable, Apple-style, as sx / style-override styles: the press shows at once
// (80ms) and lets go on a short spring. It follows `data-pressed` (set by the pointer tracker below), not CSS
// :active, which a quick tap or touch never shows and the keyboard's Space would. `colors` is the control's own
// color transition, kept next to the transform (a `transition` in sx would otherwise drop it). Reduced motion: no
// scale. The scale: 0.97 buttons, 0.92 icon buttons, 0.96 small controls, 0.98 rows and cards.
export const pressable = (scale, colors = hoverTransition("background-color")) => ({
  transition: `${colors}, ${PRESS_OUT}`,
  "&[data-pressed]": { transform: `scale(${scale})`, transition: `${colors}, ${PRESS_IN}` },
  "@media (prefers-reduced-motion: reduce)": { "&[data-pressed]": { transform: "none" } },
});

// A card you can open or pick up, under the pointer: a darker border and the theme's soft shadow. Other cards
// have no shadow (but a Board card has it at rest too), so this says "clickable". With CARD_TRANSITION on the same element. Not on touch
// screens, where a tap would leave it behind.
export const CARD_HOVER = {
  "@media (hover: hover)": {
    "&:hover": { borderColor: (theme) => alpha(theme.palette.text.primary, 0.3), boxShadow: (theme) => theme.depth.soft },
  },
};
export const CARD_TRANSITION = hoverTransition("border-color", "box-shadow");

// The same press for a card whose clickable part is inside it (`pressed`, a selector of a direct child), so the
// whole card presses with it, but not when one of its other buttons (a "..." menu) is pressed. It also gets
// CARD_HOVER.
export const pressableCard = (pressed, scale = 0.98, colors = CARD_TRANSITION) => ({
  ...CARD_HOVER,
  transition: `${colors}, ${PRESS_OUT}`,
  [`&:has(> ${pressed}[data-pressed])`]: { transform: `scale(${scale})`, transition: `${colors}, ${PRESS_IN}` },
  "@media (prefers-reduced-motion: reduce)": { [`&:has(> ${pressed}[data-pressed])`]: { transform: "none" } },
});

// The pointer tracker behind `pressable`: a primary-button pointerdown marks the clickable it landed on with
// `data-pressed`, and letting go clears it, but not before PRESS_MIN_MS, so even a trackpad tap (down and up
// within one frame) shows a whole press. A touch that turns into a scroll (pointercancel) lets go at once.
// Only elements styled with `pressable` react to the mark; React never sets it, so it never fights a render.
const PRESS_SELECTOR = 'button, a[href], [role="button"], [role="tab"], [role="menuitem"], [role="option"]';
const PRESS_MIN_MS = 100;
let pressed = null; // { element, at }

const letGo = (now = false) => {
  if (!pressed) return;
  const { element, at } = pressed;
  pressed = null;
  const clear = () => {
    // pressed again meanwhile: that press clears it
    if (pressed?.element !== element) element.removeAttribute("data-pressed");
  };
  const wait = now ? 0 : PRESS_MIN_MS - (performance.now() - at);
  if (wait > 0) setTimeout(clear, wait);
  else clear();
};

if (typeof document !== "undefined") {
  document.addEventListener(
    "pointerdown",
    (event) => {
      letGo(true);
      if (event.button !== 0) return;
      const element = event.target.closest?.(PRESS_SELECTOR);
      if (!element || element.disabled || element.getAttribute("aria-disabled") === "true") return;
      element.setAttribute("data-pressed", "");
      pressed = { element, at: performance.now() };
    },
    true,
  );
  document.addEventListener("pointerup", () => letGo(), true);
  document.addEventListener("pointercancel", () => letGo(true), true);
  window.addEventListener("blur", () => letGo(true));
}

// New content arriving when it mounts (a project tab): it slides in `dx` px from the side it came from and fades
// in, on the same spring as the tab underline, so it reads as one motion with it. The distance stays inside the
// page's padding, so no scrollbar flashes. Reduced motion: a short fade only.
const fadeInKeyframes = keyframes`
  from { opacity: 0; }
`;
const slideInKeyframes = keyframes`
  from { opacity: 0; transform: translateX(var(--slide-from)); }
`;
export const slideIn = (dx) => ({
  "--slide-from": `${dx}px`,
  "@media (prefers-reduced-motion: no-preference)": {
    animation: `${slideInKeyframes} ${SPRING.duration}ms ${SPRING.easing}`,
  },
  "@media (prefers-reduced-motion: reduce)": { animation: `${fadeInKeyframes} 150ms ${EASE_OUT}` },
});

// Loaded content arriving in blocks, one after another: each block fades in and rises 6px, 40ms after the one
// before. Only for whole sections (a column, a sprint box, a card), never for every row. It plays when the block
// mounts, so a reload that keeps the content on screen doesn't replay it. `backwards` holds the block hidden
// during its delay and leaves nothing behind once it's done. Reduced motion: a plain fade, all at once.
const riseInKeyframes = keyframes`
  from { opacity: 0; transform: translateY(6px); }
`;
const STAGGER_STEP = 40;
const REVEAL_MS = 250;
const REDUCED_FADE = { animation: `${fadeInKeyframes} 150ms ${EASE_OUT}` };
const riseIn = (delay) => `${riseInKeyframes} ${REVEAL_MS}ms ${EASE_OUT} ${delay}ms backwards`;

// one block, `order` places it in the sequence (0 = first)
export const reveal = (order = 0) => ({
  "@media (prefers-reduced-motion: no-preference)": { animation: riseIn(order * STAGGER_STEP) },
  "@media (prefers-reduced-motion: reduce)": REDUCED_FADE,
});

// a container whose direct children are the blocks, starting at `start` in the sequence; after `max` blocks the
// rest come in together, so a long list doesn't trail behind
export const revealChildren = (start = 0, max = 6) => {
  const delays = {};
  for (let n = 2; n <= max; n += 1) {
    delays[`& > :nth-child(${n})`] = { animationDelay: `${(start + n - 1) * STAGGER_STEP}ms` };
  }
  delays[`& > :nth-child(n + ${max + 1})`] = { animationDelay: `${(start + max) * STAGGER_STEP}ms` };
  return {
    "@media (prefers-reduced-motion: no-preference)": { "& > *": { animation: riseIn(start * STAGGER_STEP) }, ...delays },
    "@media (prefers-reduced-motion: reduce)": { "& > *": REDUCED_FADE },
  };
};

// The copy that follows the pointer while dragging (a board card, a backlog row): picked up, it grows a little
// and its shadow deepens, like lifting a card off the table. The shadow is a layer that fades in (opacity, not an
// animated box-shadow). `animate` is false for a keyboard drag, which just shows it lifted. Reduced motion: the
// shadow only, no scale.
const liftKeyframes = keyframes`
  from { transform: none; }
`;
const LIFT_MS = 150;
export const lifted = (scale, animate = true) => ({
  position: "relative",
  transform: `scale(${scale})`,
  cursor: "grabbing",
  "&::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    borderRadius: "inherit",
    boxShadow: 8, // a menu's: it floats over the page
    pointerEvents: "none",
  },
  ...(animate && {
    "@media (prefers-reduced-motion: no-preference)": {
      animation: `${liftKeyframes} ${LIFT_MS}ms ${EASE_OUT}`,
      "&::after": { animation: `${fadeInKeyframes} ${LIFT_MS}ms ${EASE_OUT}` },
    },
  }),
  "@media (prefers-reduced-motion: reduce)": { transform: "none" },
});

// a small thing settling in where a placeholder was (an empty message): a short fade, also with reduced motion
export const FADE_IN_SX = REDUCED_FADE;

// a loading placeholder (skeleton) only shows if loading takes more than 200ms, so a quick load goes straight
// from nothing to the content instead of flashing a skeleton first
export const LOADING_DELAY_SX = { animation: `${fadeInKeyframes} 150ms ${EASE_OUT} 200ms backwards` };

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The last thing clicked with a mouse or a finger. A keyboard "click" (Enter / Space, detail 0) clears it, so a
// dialog opened from the keyboard doesn't fly in from an old spot; so does age (a dialog that opens on its own).
// A click inside a menu or dropdown also remembers the button that opened it (`opener`, the last click outside
// one), because the menu item is gone by the time the dialog closes and goes back.
const TRIGGER_SELECTOR = 'button, a, [role="button"], [role="menuitem"], [role="tab"], [role="option"]';
const POPUP_SELECTOR = ".MuiPopover-root, .MuiPopper-root";
const TRIGGER_MAX_AGE = 600;
let lastClick = null;
let lastOpener = null;

if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (event) => {
      const trigger = event.detail > 0 ? event.target.closest?.(TRIGGER_SELECTOR) : null;
      if (!trigger) {
        lastClick = null;
        return;
      }
      const inPopup = Boolean(trigger.closest(POPUP_SELECTOR));
      if (!inPopup) lastOpener = trigger;
      lastClick = { element: trigger, opener: inPopup ? lastOpener : trigger, at: performance.now() };
    },
    true,
  );
}

// the button that was just clicked ({ element, opener }), or null
export const recentTrigger = () =>
  lastClick && performance.now() - lastClick.at < TRIGGER_MAX_AGE ? lastClick : null;
