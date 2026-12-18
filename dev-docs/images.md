# Avatars and logos (R38)

Summary of the backend's `docs/images-docs.md` (15 Dec 2026), for the frontend.

## What it does

- **Three pictures, each optional:** a user's avatar, a project's logo, a workspace's logo. Without one the frontend
  shows initials or letters, as before.
- **Fixed addresses from the id**, so no response changed: `/users/{id}/avatar`, `/projects/{id}/logo`,
  `/workspaces/{id}/logo`. Each answers the image (`image/webp`, cached privately for 5 minutes with an `ETag`) or
  `404`.
- **`404` means "no picture" or "not allowed to see it"**, never told apart. An avatar is seen by the user and by anyone
  sharing a workspace with them; a project logo by whoever can see the project; a workspace logo by its members.
- **Upload only** (nothing from Google): PNG, JPEG or WebP, at most 5 MB. The server scales it to at most 512 px (never
  up), turns JPEGs by their EXIF orientation, stores WebP and never crops.
- Nothing is audited or notified.

## Who can change what

| Picture | Change or remove | Refused |
| --- | --- | --- |
| Own avatar | the user, in any workspace state | — |
| Project logo | `EDIT_SETTINGS` (Project Manager, workspace admins); project active, workspace not archived | `403`, `409 CONFLICT` "Project is read-only.", `409 WORKSPACE_ARCHIVED` |
| Workspace logo | workspace admins; workspace not archived | `403`, `409 WORKSPACE_ARCHIVED` |

## Endpoints

| Method | Path | Answer | Function in [imagesApi.js](../src/api/imagesApi.js) |
| --- | --- | --- | --- |
| GET | `/users/{userId}/avatar`, `/projects/{id}/logo`, `/workspaces/{id}/logo` | `200` image, `304`, or `404` | `getPicture(kind, id, version)` |
| PUT | `/users/me/avatar` (multipart, one `file` part) | `204` | `uploadMyAvatar` |
| DELETE | `/users/me/avatar` | `204`, also with no picture | `removeMyAvatar` |
| PUT / DELETE | `/projects/{id}/logo` | `204` | `uploadProjectLogo` / `removeProjectLogo` |
| PUT / DELETE | `/workspaces/{id}/logo` | `204` | `uploadWorkspaceLogo` / `removeWorkspaceLogo` |

## Errors

| Code | Status | When |
| --- | --- | --- |
| `BAD_REQUEST` | 400 | no or empty `file` part ("Choose an image to upload."); can't be decoded or over 40 megapixels ("This image could not be read.") |
| `FILE_TOO_LARGE` | 413 | over 5 MB ("Image too large (max 5 MB).") |
| `FILE_TYPE_NOT_ALLOWED` | 415 | GIF, SVG, anything but PNG / JPEG / WebP |
| `ACCESS_DENIED` | 403 | a project logo without `EDIT_SETTINGS`, a workspace logo without being admin |
| `RESOURCE_NOT_FOUND` | 404 | no picture or not visible (GET); owner not visible (PUT, DELETE) |
| `CONFLICT` | 409 | "Project is read-only." |
| `WORKSPACE_ARCHIVED` | 409 | a project or workspace logo in an archived workspace |

## How the frontend does it

- **Loaded through the client as a Blob, not a bare `<img src>`.** The backend doc suggests a plain `<img>`, but it
  can't refresh an expired login (the access cookie lives 15 minutes), and its `401` would look exactly like a `404`, so
  everyone would turn into initials until a reload. [usePicture](../src/hooks/usePicture.js) asks the client, which
  refreshes once on `401`, and turns the Blob into an object URL.
- **One request per picture, shared by the page.** The hook keeps a module-level cache keyed `kind:id`: a backlog with
  the same person on 40 rows asks once, a `404` is remembered, and both are asked again after 5 minutes (the server's own
  cache time). A `null` id ("Deleted user") never asks. Another error (offline, `500`) keeps what was shown.
- **After one's own change**, `bumpPicture(kind, id)` asks again with `?v=<time>`, past the browser's 5-minute cache, and
  every component showing that picture updates (header, settings, lists). Others see it within 5 minutes.
- **Where they show:** every face goes through [UserAvatar](../src/components/general/UserAvatar.jsx) (the picture, else
  initials on a color from the id); project logos through [ProjectAvatar](../src/components/projects/ProjectAvatar.jsx)
  on the Projects list, Home's project rows and the Chats list (not the project header, which has no tile on purpose);
  workspace logos through [WorkspaceAvatar](../src/components/workspace/WorkspaceAvatar.jsx) in the sidebar's switcher
  and on the Workspaces page. A picture fills its frame (`object-fit: cover`), round for people, rounded square for
  projects and workspaces, with a hairline edge.
- **Changing one** is [PictureField](../src/components/general/PictureField.jsx): the picture as it shows, Upload /
  Change and Remove, used by Settings → Profile ([ProfileSettings](../src/components/settings/ProfileSettings.jsx), one's
  own avatar), the project's Settings → General (Logo, with `EDIT_SETTINGS` while the project is writable) and the
  Workspace settings window (Logo, admins, not while archived). A picked file is checked first (`pictureFileProblem`:
  PNG, JPEG or WebP), then cropped to a square in [PictureCropDialog](../src/components/general/PictureCropDialog.jsx)
  (drag or arrow keys to move, a slider to zoom up to 3×, a circle for avatars), drawn on a canvas at most 512 px and
  sent as WebP (PNG where the browser can't make WebP). So the server always gets a small square and the 5 MB limit
  is met by the crop; a refusal (`413` / `415` / `400`, `409`) shows inside the crop window with the picture kept. The
  crop maths are pure in [utils/picture.js](../src/utils/picture.js) (`coverScale`, `clampOffset`, `zoomOffset`,
  `cropRect`). Remove asks nothing: uploading again brings a picture back.
- A missing picture shows up in the browser console as a failed (`404`) request. That is expected.
