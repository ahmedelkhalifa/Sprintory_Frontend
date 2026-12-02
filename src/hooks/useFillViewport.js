import { useLayoutEffect, useState } from "react";

// below this a block would be a sliver (a phone held sideways, a half-height window): the page scrolls instead
const MIN_HEIGHT = 360;

// The height from an element's top to the bottom of the window, less the page's bottom padding (the <main> it sits
// in), so the element can fill what's left of the screen and scroll inside it instead of the page (the Board's
// columns). Returns [ref, height]: a callback ref for the element, and its height in px (null until measured).
// Measured again when the window resizes and when anything on the page changes height (filter chips, a header that
// wraps), since that moves the element's top. Never less than `min`.
export const useFillViewport = (min = MIN_HEIGHT) => {
  const [node, setNode] = useState(null);
  const [height, setHeight] = useState(null);

  useLayoutEffect(() => {
    if (!node) return undefined;
    const main = node.closest("main") ?? document.body;

    const measure = () => {
      const top = node.getBoundingClientRect().top + window.scrollY;
      const bottom = parseFloat(getComputedStyle(main).paddingBottom) || 0;
      setHeight(Math.max(min, Math.floor(window.innerHeight - top - bottom)));
    };

    measure();
    // main's children, not main: main stretches to the window, so it wouldn't change size when the page gets shorter
    const observer = new ResizeObserver(measure);
    Array.from(main.children).forEach((child) => observer.observe(child));
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [node, min]);

  return [setNode, height];
};
