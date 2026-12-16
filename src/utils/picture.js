// Avatars and logos (backend images-docs.md): one picture per user, project and workspace, each at a fixed address
// built from the id, answering the image or 404 when there is none (or the caller may not see it).

// "user" | "project" | "workspace" -> the API path (relative to VITE_API_URL)
export const picturePath = (kind, id) => (kind === "user" ? `/users/${id}/avatar` : `/${kind}s/${id}/logo`);

export const pictureKey = (kind, id) => `${kind}:${id}`;

// a "Deleted user" has a null id, and some lists have none at all: those show initials without asking
export const hasPictureId = (id) => id !== null && id !== undefined && id !== "";

// how long a loaded picture (or a "none") is trusted: the backend lets browsers cache one for 5 minutes, so someone
// else's change shows up after that anyway
export const PICTURE_TTL_MS = 5 * 60 * 1000;

// `entry` is { url, at, pending } from the picture cache; a request on its way counts as fresh, so it's never sent twice
export const isFreshPicture = (entry, now) => Boolean(entry) && (entry.pending || now - entry.at < PICTURE_TTL_MS);

// what the backend takes (images-docs §3): PNG, JPEG or WebP, never GIF or SVG
export const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const PICTURE_ACCEPT = PICTURE_TYPES.join(",");
// the server scales a picture to at most this on its long side; the crop never sends more
export const PICTURE_MAX_PX = 512;

// the browser's own check before the crop window opens; the backend reads the content and decides
export const pictureFileProblem = (file) =>
  PICTURE_TYPES.includes(file?.type) ? "" : "Only PNG, JPEG and WebP images are allowed.";

// The crop window: a square `view` (px) shows the picture at `zoom` times the size that just covers it, moved by
// `offset` ({ x, y }: where the picture's top-left corner sits in the square, never positive).
export const coverScale = (width, height, view) => view / Math.min(width, height);

// the picture never leaves a gap inside the square
export const clampOffset = ({ x, y }, shown, view) => ({
  x: Math.min(0, Math.max(view - shown.width, x)),
  y: Math.min(0, Math.max(view - shown.height, y)),
});

export const centeredOffset = (shown, view) => ({ x: (view - shown.width) / 2, y: (view - shown.height) / 2 });

// zooming keeps the point in the middle of the square where it was
export const zoomOffset = (offset, from, to, view) => ({
  x: view / 2 - (view / 2 - offset.x) * (to / from),
  y: view / 2 - (view / 2 - offset.y) * (to / from),
});

// the square of the original picture the window shows, in its own pixels, and the size to draw it at
export const cropRect = (offset, scale, view) => {
  const size = view / scale;
  // 0 - …: never -0
  return { x: (0 - offset.x) / scale, y: (0 - offset.y) / scale, size, output: Math.max(1, Math.min(PICTURE_MAX_PX, Math.round(size))) };
};

// the backend's own texts for the upload refusals; CONFLICT here is "Project is read-only.", not a taken name
export const PICTURE_ERROR_MESSAGES = {
  BAD_REQUEST: null,
  FILE_TOO_LARGE: null,
  FILE_TYPE_NOT_ALLOWED: null,
  CONFLICT: null,
  WORKSPACE_ARCHIVED: null,
};
