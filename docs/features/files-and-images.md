# Files, attachments, avatars and logos

Task attachments, the project's Files tab, and user avatars with project and workspace logos.

**Requirements:** R25 file attachments and sharing (avatars and logos are an R25 extension in the backend), R38 secure file handling. **Backend:** [attachments-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/attachments-docs.md), [project-files-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/project-files-docs.md), [images-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/images-docs.md), [s3-storage-docs.md](https://github.com/ahmedelkhalifa/Sprintory_Backend/blob/main/docs/s3-storage-docs.md).
**Related:** [api-integration.md §7](../api-integration.md#7-files) (uploads and downloads) · [integrations.md §3](integrations.md#3-slack) (Slack file copies)

## 1. Task attachments

| | |
| --- | --- |
| Where | the Attachments section of a task's or subtask's **full page**, under the description; not in the drawer |
| Components | [src/components/tasks/attachments/](../../src/components/tasks/attachments/): `TaskAttachments`, `AttachmentTable`, `AttachmentImage`, `AttachmentViewer`, `AttachmentIcon`, `AddProjectFileDialog` |
| API | [attachmentsApi.js](../../src/api/attachmentsApi.js) |
| Helpers | [utils/attachment.js](../../src/utils/attachment.js) (`MAX_ATTACHMENT_FILES`, `MAX_ATTACHMENT_MB`, `attachmentKey`, `isProjectFile`, `formatFileSize`), `validateAttachments` in [utils/validation.js](../../src/utils/validation.js) |
| Permissions | upload with the task's `canEdit`; delete needs `canEdit` and the file's own `canDelete` |
| Tests | `tests/attachment.test.js` |
| Status | Implemented; the backend is in `main`. |

### Upload, download and delete

- **Uploads are multipart, all or nothing.** `validateAttachments` checks the count and size first, then the backend decides. The list reloads after an upload, because images come back as `.webp`.
- **Downloads go through the client as a Blob, never a plain link**, because a plain link cannot refresh an expired login. The client reads a Blob error back into JSON.
- **Previews.** Images are plain `<img>` elements ([AttachmentImage](../../src/components/tasks/attachments/AttachmentImage.jsx)). On an error they call `refreshSession()` once.
- **URLs in responses.** `downloadUrl` / `previewUrl` already start with `/api/v1`, so they go after the backend's origin, not after `VITE_API_URL`.

### Project files on a task

- **They appear in the same list** with `source: "PROJECT"`. Rows are keyed by `attachmentKey`, because ids can repeat between the two sources.
- **How they differ from attachments.** A project file has a "Project file" tag and its description. It is downloaded from the project files, and it has **Remove from task** (detach) instead of Delete.
- **Adding one.** Members who can edit use **Add from project files** ([AddProjectFileDialog](../../src/components/tasks/attachments/AddProjectFileDialog.jsx)).

## 2. Project files (Files tab)

| | |
| --- | --- |
| Route | `…/files` (members only; a workspace admin outside the project gets 403) |
| Components | [src/components/files/](../../src/components/files/): `ProjectFilesTab`, `FileTable`, `AttachFileDialog`, `EditFileDialog`, `DeleteFileDialog`, `FileTasksDialog`; [SlackFilesNotice](../../src/components/integrations/SlackFilesNotice.jsx) |
| API | [projectFilesApi.js](../../src/api/projectFilesApi.js) |
| Helpers | [utils/projectFile.js](../../src/utils/projectFile.js), `validateAttachments` |
| Permissions | `EDIT_TASKS` uploads and attaches; a file's own `canEdit` renames, describes and deletes |
| Tests | `tests/projectFile.test.js` |
| Status | Implemented; the backend is in `main`. |

### What the tab shows

- **Files that belong to the project.** They follow the attachments' rules: at most 5 files of 20 MB each.
- **Search and order** happen on the server.
- **The table** ([FileTable](../../src/components/files/FileTable.jsx)) shows the name and description, who added it, the date, the size, "Used in 3 tasks" and a ⋯ menu.

### What people can do

- **Upload** with the button, by dropping files, or from the project header's ⋯ → Upload file. The header item opens the tab with router state `upload`.
- **Attach** a file to chosen tasks or, in Scrum, to a planned or active sprint's tasks as they are now ([AttachFileDialog](../../src/components/files/AttachFileDialog.jsx)).
- **Rename and describe** a file ([EditFileDialog](../../src/components/files/EditFileDialog.jsx)). The backend keeps the extension.
- **Delete** a file from the project and from every task it is on ([DeleteFileDialog](../../src/components/files/DeleteFileDialog.jsx)). The dialog names those tasks first.
- **Read-only projects** can only list and download.
- **Slack.** When Slack file sync is on, a notice tells uploaders which channels get a copy.

## 3. Avatars and logos

| | |
| --- | --- |
| What | a user's avatar, a project's logo and a workspace's logo; each is optional |
| API | [imagesApi.js](../../src/api/imagesApi.js); a fixed address per id that answers with the image or `404` |
| Hook | [usePicture](../../src/hooks/usePicture.js) (`bumpPicture` after one's own change) |
| Components | [PictureField](../../src/components/general/PictureField.jsx), [PictureCropDialog](../../src/components/general/PictureCropDialog.jsx), [UserAvatar](../../src/components/general/UserAvatar.jsx), [ProjectAvatar](../../src/components/projects/ProjectAvatar.jsx), [WorkspaceAvatar](../../src/components/workspace/WorkspaceAvatar.jsx) |
| Helpers | [utils/picture.js](../../src/utils/picture.js) |
| Tests | `tests/picture.test.js` |
| Status | Implemented; the backend is in `main`. |

- **Never put a picture in a bare `<img src>`.** `usePicture` loads it through the client, so an expired login is refreshed first.
  - It makes one request per picture for the whole page.
  - It remembers a `404` (no picture).
  - It asks again after 5 minutes.
- **Changing a picture.** `PictureField` offers Upload, Change and Remove. It first crops the picture square, then sends it as WebP of at most 512 px. It appears in:
  - Settings → Profile, for one's own avatar ([ProfileSettings](../../src/components/settings/ProfileSettings.jsx));
  - the project's Settings → General (`EDIT_SETTINGS`, writable);
  - the Workspace settings window (admins, not archived).
- **Where pictures show:**
  - faces: `UserAvatar` (the picture, else initials);
  - project logos: `ProjectAvatar` (Projects list, Home's project rows, Chats list; not the project header);
  - workspace logos: `WorkspaceAvatar` (the sidebar's switcher, the Workspaces page).

## 4. Known limitations

- **No browser check against S3.** None is recorded in this repository for uploads and downloads with the backend's S3 storage.
- **Old history entries.** Which history value holds the file name was assumed when attachments were built. Check the history lines for uploads against the backend document.
- **No component tests.** The tables and dialogs have no automated tests.
