import api from "./client";

// Project files (R25, backend project-files-docs.md). Reading needs VIEW_WORK; uploading, attaching and detaching
// EDIT_TASKS; renaming and deleting the file's own `canEdit` (the uploader, or the Project Manager). A completed or
// archived project, or an archived workspace, can still list and download; every change answers 409.

// params: { q, order (NEWEST | NAME | SIZE), page, size } -> PageResponse<ProjectFileResponse>
export const listProjectFiles = (projectId, params, signal) =>
  api.get(`/projects/${projectId}/files`, { params, signal }).then((res) => res.data);

// 1 to 5 files, all or nothing, exactly like a task upload; `onProgress` gets the share sent, from 0 to 1
export const uploadProjectFiles = (projectId, files, onProgress) => {
  const form = new FormData();
  for (const file of files) form.append("files", file);
  return api
    .post(`/projects/${projectId}/files`, form, { onUploadProgress: ({ progress }) => onProgress?.(progress ?? 0) })
    .then((res) => res.data);
};

// { fileName?, description?, clearDescription? } -> the updated file (the name may come back with its extension)
export const updateProjectFile = (fileId, body) => api.patch(`/project-files/${fileId}`, body).then((res) => res.data);

// no restore: the file also leaves every task it was attached to
export const deleteProjectFile = (fileId) => api.delete(`/project-files/${fileId}`);

// the file as a Blob, through the client so an expired login refreshes (see attachmentsApi's download)
export const downloadProjectFile = (fileId) =>
  api.get(`/project-files/${fileId}`, { responseType: "blob" }).then((res) => res.data);

// the live tasks and subtasks the file is attached to: [{ id, key, title, parentTaskId }], by key number
export const listProjectFileTasks = (fileId, signal) =>
  api.get(`/project-files/${fileId}/tasks`, { signal }).then((res) => res.data);

// { taskIds: [...] } (1 to 100) or { sprintId } (a planned or active sprint: its top-level tasks as they are now)
// -> { attached, alreadyAttached }
export const attachProjectFile = (fileId, body) => api.post(`/project-files/${fileId}/tasks`, body).then((res) => res.data);

// takes the file off one task; the project file stays
export const detachProjectFile = (fileId, taskId) => api.delete(`/project-files/${fileId}/tasks/${taskId}`);
