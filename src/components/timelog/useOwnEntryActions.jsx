import { useState } from "react";
import ConfirmDialog from "../general/ConfirmDialog";
import LogTimeDialog from "./LogTimeDialog";
import { deleteTimeEntry } from "../../api/timeEntriesApi";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { TIME_ERROR_MESSAGES } from "../../constants/timeLog";
import { errorCode } from "../../utils/apiError";
import { timeEntryLabel } from "../../utils/timeLog";
import { entryTask } from "../../utils/timeReport";

/**
 * Edit and delete for the caller's OWN entries in a time report (PMP-50 keeps the reports read-only: nobody changes
 * someone else's time, a manager included): the same Log time window and delete question as the task page (PMP-49).
 * `onChanged()` runs after a save or delete, and after a refusal that means the list is out of date, so the report
 * loads again. Render `dialogs` once, anywhere in the component; `edit(entry)` / `remove(entry)` open them.
 */
export const useOwnEntryActions = (onChanged) => {
  const [editing, setEditing] = useState(null); // the entry being edited, while the window is open
  const shownEditing = useLatched(editing);
  const [deleting, setDeleting] = useState(null); // the entry being deleted, while asking
  const shownDeleting = useLatched(deleting);
  const removal = useSubmit(TIME_ERROR_MESSAGES);

  const confirmDelete = async () => {
    const { ok, error } = await removal.run(() => deleteTimeEntry(entryTask(deleting), deleting.id));
    if (ok) {
      setDeleting(null);
      onChanged();
    } else if (errorCode(error) === "RESOURCE_NOT_FOUND") {
      onChanged(); // already gone: the list drops it behind the message
    }
  };

  const dialogs = (
    <>
      {shownEditing && (
        <LogTimeDialog
          open={Boolean(editing)}
          task={entryTask(shownEditing)}
          entry={shownEditing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
          onStale={onChanged}
        />
      )}
      {shownDeleting && (
        <ConfirmDialog
          open={Boolean(deleting)}
          tone="danger"
          title="Delete logged time?"
          message={`${timeEntryLabel(shownDeleting)} will be removed from ${shownDeleting.taskKey}'s total.`}
          confirmLabel="Delete"
          loading={removal.submitting}
          error={removal.error}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );

  return {
    edit: setEditing,
    remove: (entry) => {
      removal.clearError();
      setDeleting(entry);
    },
    dialogs,
  };
};
