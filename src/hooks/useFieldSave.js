import { useState } from "react";
import { useSubmit } from "./useSubmit";
import { TASK_ERROR_MESSAGES } from "../constants/tasks";
import { isRichTextError } from "../utils/richText";

/**
 * Saving a task page one field at a time (Jira-style), for both tasks and subtasks:
 * const fields = useFieldSave(task, { toValues: taskValues, validate: validateTask, toChanges: taskChanges,
 *   send: (changes) => updateTask(projectId, task.id, changes), onSaved: setTask });
 * `fields.save(patch)` checks the edited field(s) with `validate`, sends only what changed (`toChanges`) and hands
 * the saved task to `onSaved`. It answers { ok }, or { ok: false, invalid } while a field error shows (the
 * backend's VALIDATION_ERROR lands there too, and a refused rich text or mention under `description`), or { ok: false, error, changes } for any other refusal, whose text
 * is in `fields.error`. `fields.send(changes)` sends changes as they are (e.g. again after a confirmation).
 * `deferred` (a form with Save and Cancel, the board's center window): `save(patch)` only checks the fields and keeps
 * them in `fields.draft` (keyed like the task's own fields, so `{ ...task, ...draft }` shows them); `commit()` sends
 * the whole draft once and answers like `save`; `discard()` forgets it.
 */
export const useFieldSave = (task, { toValues, validate, toChanges, send, onSaved, deferred = false }) => {
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState({});
  const submit = useSubmit(TASK_ERROR_MESSAGES);

  const clearFieldError = (field) => {
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const sendChanges = async (changes) => {
    const { ok, result, error } = await submit.run(() => send(changes));
    if (ok) {
      setDraft({});
      onSaved(result);
    }
    return { ok, error };
  };

  // sends `changes` and puts a refusal where it belongs
  const sendChecked = async (changes) => {
    const { ok, error } = await sendChanges(changes);
    if (ok) return { ok: true };
    const data = error.response?.data;
    if (data?.code === "VALIDATION_ERROR" && data.fieldErrors) {
      setErrors((prev) => ({ ...prev, ...data.fieldErrors }));
      submit.clearError();
      return { ok: false, invalid: true };
    }
    // a refused rich text or mention belongs under the description (backend mentions-docs §5)
    if (isRichTextError(error)) {
      setErrors((prev) => ({ ...prev, description: data.message }));
      submit.clearError();
      return { ok: false, invalid: true };
    }
    return { ok: false, error, changes };
  };

  const save = async (patch) => {
    const fields = Object.keys(patch);
    const values = { ...toValues(task), ...draft, ...patch };
    const found = validate(values);
    // only the edited fields' errors change; the others keep theirs
    setErrors((prev) => ({ ...prev, ...Object.fromEntries(fields.map((field) => [field, found[field] ?? ""])) }));
    if (fields.some((field) => found[field])) return { ok: false, invalid: true };

    if (deferred) {
      setDraft((prev) => ({ ...prev, ...patch }));
      return { ok: true };
    }
    const changes = toChanges(task, values);
    if (Object.keys(changes).length === 0) return { ok: true };
    return sendChecked(changes);
  };

  // deferred: the whole draft at once; { ok, unchanged } when there was nothing to send
  const commit = async () => {
    const values = { ...toValues(task), ...draft };
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return { ok: false, invalid: true };
    const changes = toChanges(task, values);
    if (Object.keys(changes).length === 0) return { ok: true, unchanged: true };
    return sendChecked(changes);
  };

  const discard = () => {
    setDraft({});
    setErrors({});
    submit.clearError();
  };

  return {
    errors,
    clearFieldError,
    save,
    send: sendChanges,
    draft,
    commit,
    discard,
    submitting: submit.submitting,
    error: submit.error,
    clearError: submit.clearError,
  };
};
