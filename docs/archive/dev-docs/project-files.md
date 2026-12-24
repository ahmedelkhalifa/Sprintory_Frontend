# Project files (R25)

Summary of the backend's `docs/project-files-docs.md` (15 Dec 2026), for the frontend.

## What it does

- **A project file belongs to the project**, listed on its **Files** tab with a name, an optional description, a type,
  a size, who uploaded it and when.
- **The same file rules as task attachments** ([attachments.md](attachments.md)): the type is read from the content,
  20 MB per file, 5 per upload, all or nothing, images come back as `.webp`. No total limit per project.
- **Reuse on tasks:** a file can be attached to one task, to chosen tasks (up to 100 at once, subtasks allowed) or to
  every top-level task of a planned or active sprint, without uploading it again. Attaching to a sprint is one-time:
  tasks added later don't get it. Tasks that already have it are skipped and counted.
- **Detaching** takes it off one task only. **Deleting** removes it from the tab and from every task, with no restore,
  and is the only action written to the audit log (`PROJECT_FILE_DELETED`).
- **Rename and describe** after upload; the content never changes, and a name always keeps an extension of its type
  (`Brand 2027` → `Brand 2027.pdf`).
- **Read-only** (completed or archived project, archived workspace): listing and downloading still work, every change
  answers `409`.

## Who can do what

| Action | Not in the project | Workspace admin outside it | Viewer | Other roles | Project Manager |
| --- | --- | --- | --- | --- | --- |
| List, download, see which tasks use a file | 404 | 403 | yes | yes | yes |
| Upload, attach, detach | 404 | 403 | no | yes | yes |
| Rename / describe / delete own file | 404 | 403 | no | yes | yes |
| … someone else's file | 404 | 403 | no | no | yes |

`VIEW_WORK` reads, `EDIT_TASKS` uploads and attaches, the uploader with `EDIT_TASKS` or `MODERATE_COMMENTS` (the PM)
changes and deletes. The response's `canEdit` already says the last one for the caller.

## Endpoints

| Method | Path | Answer | Function in [projectFilesApi.js](../src/api/projectFilesApi.js) |
| --- | --- | --- | --- |
| GET | `/projects/{id}/files?q=&order=NEWEST\|NAME\|SIZE&page=&size=` | `PageResponse<ProjectFileResponse>` | `listProjectFiles` |
| POST | `/projects/{id}/files` (multipart, `files` parts) | `201` + array | `uploadProjectFiles` |
| PATCH | `/project-files/{fileId}` `{ fileName?, description?, clearDescription? }` | the file | `updateProjectFile` |
| DELETE | `/project-files/{fileId}` | `204` | `deleteProjectFile` |
| GET | `/project-files/{fileId}` | the file (download) | `downloadProjectFile` |
| GET | `/project-files/{fileId}/preview` | the image | `previewUrl` through `AttachmentImage` |
| GET | `/project-files/{fileId}/tasks` | `[{ id, key, title, parentTaskId }]` | `listProjectFileTasks` |
| POST | `/project-files/{fileId}/tasks` `{ taskIds }` or `{ sprintId }` | `{ attached, alreadyAttached }` | `attachProjectFile` |
| DELETE | `/project-files/{fileId}/tasks/{taskId}` | `204` | `detachProjectFile` |

```jsonc
// ProjectFileResponse
{
  "id": 41, "fileName": "Brand guidelines.pdf", "description": "Colours, logo and fonts",  // user input: text only
  "contentType": "application/pdf", "sizeBytes": 2097152, "image": false,
  "uploader": { "id": 7, "name": "Ada Lovelace" },  // null if the account is gone
  "uploadedAt": "2026-12-15T10:20:00Z",
  "downloadUrl": "/api/v1/project-files/41", "previewUrl": null,
  "attachedTaskCount": 3, "canEdit": true
}
```

## Errors

| Code | Status | When |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | a bad PATCH or attach body |
| `BAD_REQUEST` | 400 | "Some tasks are not in this project.", an empty file, an unknown `order` |
| `TOO_MANY_FILES` | 400 | more than 5 files |
| `ACCESS_DENIED` | 403 | a Viewer changing anything, someone else's file without being PM, a workspace admin outside |
| `RESOURCE_NOT_FOUND` | 404 | "Project file not found." / "Sprint not found." / "Task not found." / "This file is not attached to the task." |
| `CONFLICT` | 409 | "Project is read-only." / "This sprint has ended." |
| `WORKSPACE_ARCHIVED` | 409 | any change in an archived workspace |
| `FILE_TOO_LARGE` / `FILE_TYPE_NOT_ALLOWED` | 413 / 415 | as task uploads |

The backend's 404 and 400 messages say which file, sprint or task, so `PROJECT_FILE_ERROR_MESSAGES` shows them as
they come.

## How the frontend does it

- **The Files tab** ([ProjectFilesTab](../src/components/files/ProjectFilesTab.jsx), route `…/files`, members only in
  `tabList.js`, since a workspace admin outside the project gets `403`): one card with the title, a search (`q`, sent
  after a pause), the order (Newest first / Name / Largest first, `PROJECT_FILE_ORDERS`) and Upload (`EDIT_TASKS` and
  writable); then the table ([FileTable](../src/components/files/FileTable.jsx)) in the task Attachments' look: icon or
  thumbnail, name with its description under it, added by, date, size, "Used in 3 tasks", and a ⋯ with Download,
  Tasks using it, Attach to tasks, Rename or describe and Delete (the last two by `canEdit` and writable). 20 a page.
  On a narrow card who, when and "used in" move under the name.
- **Upload:** the button, a drop on the card, or the project header's ⋯ → Upload file, which opens the tab with
  router state `upload` and the file picker. `validateAttachments` checks first; after an upload the list goes back to
  page one, newest first, so the new files are in view.
- **Downloads** are a Blob through the client, like attachments; an image's name opens the existing `AttachmentViewer`
  (`previewUrl` and `fileName` are the same fields as an attachment's, so `AttachmentImage` / `AttachmentIcon` work
  as they are).
- **Windows:** [AttachFileDialog](../src/components/files/AttachFileDialog.jsx) (Chosen tasks: a server search of the
  project's tasks, up to 100; in Scrum also A sprint: planned and active ones, `attachableSprints`), then a snackbar
  with `attachResultText` ("Attached to 2 tasks (1 already had it)."); [EditFileDialog](../src/components/files/EditFileDialog.jsx)
  (`fileUpdateRequest` sends only what changed, an emptied description as `clearDescription`; the snackbar shows the
  name the backend kept); [DeleteFileDialog](../src/components/files/DeleteFileDialog.jsx) (names the tasks that lose
  it, `deleteFileMessage`); [FileTasksDialog](../src/components/files/FileTasksDialog.jsx) (the tasks, each a link).
  Helpers in [utils/projectFile.js](../src/utils/projectFile.js).
- **On a task** (§3.9, §6.2): the task's Attachments list shows the project files on it with a "Project file" tag, with
  Remove from task (detach) instead of Delete and an "Add from project files" picker; details in
  [attachments.md](attachments.md). History lines "attached project file x" / "removed project file x"; the delete's
  audit entry `PROJECT_FILE_DELETED` is in [audit-log.md](audit-log.md).
- Attaching from a sprint's own menu (the doc's optional §6.3) isn't offered: the Files tab's sprint choice does it.
