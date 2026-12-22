import { useLayoutEffect, useState } from "react";

// An element's width in px, measured again whenever it changes size (the window, the sidebar folding). Returns
// [ref, width]: a callback ref for the element, and its width (null until measured).
export const useElementWidth = () => {
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(null);

  useLayoutEffect(() => {
    if (!node) return undefined;
    const measure = () => setWidth(Math.round(node.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return [setNode, width];
};
