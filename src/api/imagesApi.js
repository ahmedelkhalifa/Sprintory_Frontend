import api from "./client";
import { picturePath } from "../utils/picture";

// Avatars and logos (backend images-docs.md). Every picture is optional: without one the GET answers 404 and the
// frontend shows initials. PUT takes PNG, JPEG or WebP up to 5 MB (stored as WebP, at most 512 px), DELETE is safe to
// repeat. Nothing is audited or notified.

// the picture as a Blob, through the client so an expired login refreshes (a bare <img> would just fail). `version`
// skips the browser's 5-minute cache after one's own change
export const getPicture = (kind, id, version) =>
  api
    .get(picturePath(kind, id), { responseType: "blob", params: version ? { v: version } : undefined })
    .then((res) => res.data);

// one part named `file`; no Content-Type here, the browser adds the multipart boundary
const pictureForm = (file) => {
  const form = new FormData();
  form.append("file", file);
  return form;
};

// only one's own avatar can change, in every workspace state
export const uploadMyAvatar = (file) => api.put("/users/me/avatar", pictureForm(file));
export const removeMyAvatar = () => api.delete("/users/me/avatar");

// EDIT_SETTINGS, project active, workspace not archived
export const uploadProjectLogo = (projectId, file) => api.put(picturePath("project", projectId), pictureForm(file));
export const removeProjectLogo = (projectId) => api.delete(picturePath("project", projectId));

// workspace admins, workspace not archived
export const uploadWorkspaceLogo = (workspaceId, file) => api.put(picturePath("workspace", workspaceId), pictureForm(file));
export const removeWorkspaceLogo = (workspaceId) => api.delete(picturePath("workspace", workspaceId));
