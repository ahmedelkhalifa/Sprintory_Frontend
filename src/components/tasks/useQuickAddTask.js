import { useState } from "react";
import { createTask } from "../../api/tasksApi";
import { useSubmit } from "../../hooks/useSubmit";
import { TASK_ERROR_MESSAGES, TASK_TYPES } from "../../constants/tasks";
import { validateTask } from "../../utils/validation";

// What a quick add keeps (the Kanban board's bar, the backlog's "Add a task…" row): a type, a title, Enter.
// The title clears after a create and the field keeps the focus, so several tasks can be added in a row; details
// are set later in the task's window. New tasks start in the board's first column and last in the backlog.
export const useQuickAddTask = (projectId, onCreated) => {
  const [title, setTitleValue] = useState("");
  const [type, setType] = useState(TASK_TYPES.STORY.value);
  const [titleError, setTitleError] = useState("");
  const submit = useSubmit(TASK_ERROR_MESSAGES);

  const setTitle = (value) => {
    setTitleValue(value);
    if (titleError) setTitleError("");
    if (submit.error) submit.clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const error = validateTask({ title }).title ?? "";
    setTitleError(error);
    if (error || submit.submitting) return;

    const { ok, error: apiError } = await submit.run(() => createTask(projectId, { title: title.trim(), type }));
    if (ok) {
      setTitleValue("");
      onCreated();
      return;
    }
    const fieldError = apiError.response?.data?.fieldErrors?.title;
    if (fieldError) {
      setTitleError(fieldError);
      submit.clearError();
    }
  };

  return { title, setTitle, type, setType, message: titleError || submit.error, submitting: submit.submitting, handleSubmit };
};
