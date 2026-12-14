// a Mac (or iPhone / iPad) shows ⌘ in shortcut hints, everything else Ctrl
export const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);
