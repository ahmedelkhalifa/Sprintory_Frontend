import { useEffect, useSyncExternalStore } from "react";
import { getPicture } from "../api/imagesApi";
import { hasPictureId, isFreshPicture, pictureKey } from "../utils/picture";

// The avatars and logos on screen, shared by every component: "user:7" -> { url, at, pending }, where `url` is an
// object URL of the loaded picture or null for none. One request per picture however many rows show it, a 404 is
// remembered, and both are asked again after PICTURE_TTL_MS.
const entries = new Map();
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const store = (key, url) => {
  const old = entries.get(key)?.url;
  entries.set(key, { url, at: Date.now(), pending: false });
  listeners.forEach((listener) => listener());
  // after the components have the new one
  if (old && old !== url) URL.revokeObjectURL(old);
};

const request = (kind, id, version) => {
  const key = pictureKey(kind, id);
  const entry = entries.get(key);
  if (!version && isFreshPicture(entry, Date.now())) return;
  // the old picture stays on screen until the new answer is in
  entries.set(key, { url: entry?.url ?? null, at: entry?.at ?? 0, pending: true });
  getPicture(kind, id, version)
    .then((blob) => store(key, URL.createObjectURL(blob)))
    // 404 is "no picture"; anything else (offline, a server error) keeps what was shown
    .catch((err) => store(key, err.response?.status === 404 ? null : (entries.get(key)?.url ?? null)));
};

// after one's own upload or removal: load it again past the browser's cache, everywhere it's on screen
export const bumpPicture = (kind, id) => {
  if (hasPictureId(id)) request(kind, id, Date.now());
};

// the picture's object URL, or null while loading, without one, or without an id
export const usePicture = (kind, id) => {
  const known = hasPictureId(id);
  const key = known ? pictureKey(kind, id) : null;
  const url = useSyncExternalStore(subscribe, () => (key ? (entries.get(key)?.url ?? null) : null));

  useEffect(() => {
    if (known) request(kind, id);
  }, [kind, id, known]);

  return url;
};
