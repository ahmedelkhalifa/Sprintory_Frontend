// Project files (R25, backend project-files-docs.md): files that belong to the project, listed on its Files tab and
// attached to tasks without uploading them again. The same file rules as task attachments (utils/attachment.js).

// the list's orders (§3.1); NEWEST is the backend's default
export const PROJECT_FILE_ORDERS = [
  { value: "NEWEST", label: "Newest first" },
  { value: "NAME", label: "Name (A–Z)" },
  { value: "SIZE", label: "Largest first" },
];

export const MAX_FILE_NAME = 255;
export const MAX_FILE_DESCRIPTION = 500;
// one attach request takes at most this many tasks (§3.7)
export const MAX_ATTACH_TASKS = 100;

const tasksWord = (count) => (count === 1 ? "task" : "tasks");

// "Used in" for `attachedTaskCount`: "3 tasks", or "" for none
export const usedInText = (count) => (count > 0 ? `${count} ${tasksWord(count)}` : "");

// only a sprint that hasn't ended can be attached to (§3.7)
export const attachableSprints = (sprints = []) =>
  sprints.filter((sprint) => sprint.status === "PLANNED" || sprint.status === "ACTIVE");

// the answer of an attach, { attached, alreadyAttached }, as one sentence
export const attachResultText = ({ attached = 0, alreadyAttached = 0 } = {}) => {
  if (attached === 0 && alreadyAttached === 0) return "There were no tasks to attach it to.";
  if (attached === 0) return alreadyAttached === 1 ? "That task already had this file." : `All ${alreadyAttached} tasks already had this file.`;
  const already = alreadyAttached > 0 ? ` (${alreadyAttached} already had it)` : "";
  return `Attached to ${attached} ${tasksWord(attached)}${already}.`;
};

// the edit window's checks; the backend also cleans the name and adds the type's extension
export const validateFileEdit = ({ fileName, description }) => {
  const errors = {};
  const name = fileName.trim();
  if (!name) errors.fileName = "Name is required.";
  else if (name.length > MAX_FILE_NAME) errors.fileName = `Name must be at most ${MAX_FILE_NAME} characters.`;
  if (description.trim().length > MAX_FILE_DESCRIPTION) {
    errors.description = `Description must be at most ${MAX_FILE_DESCRIPTION} characters.`;
  }
  return errors;
};

// the PATCH body (§3.3): only what changed; an emptied description is `clearDescription`, never both
export const fileUpdateRequest = (file, { fileName, description }) => {
  const body = {};
  const name = fileName.trim();
  const text = description.trim();
  if (name !== file.fileName) body.fileName = name;
  if (text !== (file.description ?? "")) {
    if (text) body.description = text;
    else body.clearDescription = true;
  }
  return body;
};

// the tasks' keys in a sentence: "SP-1, SP-2 and SP-3", the rest as "and 4 more" after five
export const taskKeysText = (tasks, max = 5) => {
  const keys = tasks.map((task) => task.key);
  if (keys.length <= 1) return keys.join("");
  if (keys.length > max) return `${keys.slice(0, max).join(", ")} and ${keys.length - max} more`;
  return `${keys.slice(0, -1).join(", ")} and ${keys[keys.length - 1]}`;
};

// what Delete warns about; `tasks` (§3.6) is null while it loads, then the count alone has to do
export const deleteFileMessage = (file, tasks) => {
  const start = `"${file.fileName}" will be deleted from the project for everyone.`;
  const count = tasks ? tasks.length : file.attachedTaskCount;
  if (!count) return `${start} This can't be undone.`;
  const which = tasks?.length ? ` (${taskKeysText(tasks)})` : "";
  return `${start} It's attached to ${count} ${tasksWord(count)}${which} and will be removed from ${count === 1 ? "it" : "them"} too. This can't be undone.`;
};
