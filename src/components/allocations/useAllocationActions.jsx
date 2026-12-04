import { useState } from "react";
import { Alert, Snackbar } from "@mui/material";
import ConfirmDialog from "../general/ConfirmDialog";
import AllocationDialog from "./AllocationDialog";
import { deleteAllocation } from "../../api/allocationsApi";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import {
  ALLOCATION_ERROR_MESSAGES,
  ALLOCATION_READ_ONLY_CODES,
  allocationWarningText,
  deleteAllocationQuestion,
} from "../../utils/allocation";

// Allocate / Edit / Delete with their windows, shared by the Allocations page and the task's section.
// `people` feed the window's person list; `task` makes every new allocation a task allocation (its dates suggested).
// After a change, or after a refusal that means the project turned read-only (§7.2 step 8), `onChanged()` reloads.
// Returns { allocate(userId?), edit(allocation), remove(allocation), elements } — render `elements` once.
export const useAllocationActions = ({ projectId, people, task = null, onChanged }) => {
  const [dialog, setDialog] = useState(null); // { allocation } to edit, { userId } to allocate, or null
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState(null); // { severity, text }
  const shownDialog = useLatched(dialog);
  const shownRemoving = useLatched(removing);
  const remove = useSubmit(ALLOCATION_ERROR_MESSAGES);

  const saved = ({ allocation, warnings = [], name }) => {
    setDialog(null);
    onChanged();
    // saving went through; what doesn't fit the project share is said once more after the window closes (§7.3)
    const texts = warnings.map((warning) => allocationWarningText(warning, name ?? allocation?.user?.name)).filter(Boolean);
    setNotice(texts.length > 0 ? { severity: "warning", text: `Saved. ${texts.join(" ")}` } : { severity: "success", text: "Allocation saved." });
  };

  const confirmRemove = async () => {
    const { ok, error } = await remove.run(() => deleteAllocation(projectId, removing.id));
    if (ok) {
      setRemoving(null);
      onChanged();
      setNotice({ severity: "success", text: "Allocation removed." });
      return;
    }
    const code = error?.response?.data?.code;
    if (ALLOCATION_READ_ONLY_CODES.includes(code) || code === "RESOURCE_NOT_FOUND") {
      // read-only now, or already gone: the window closes and the list shows what is true
      setRemoving(null);
      onChanged();
      setNotice({ severity: "error", text: error.response.data.message ?? ALLOCATION_ERROR_MESSAGES.RESOURCE_NOT_FOUND });
    }
  };

  const closeDialog = () => setDialog(null);

  const elements = (
    <>
      {shownDialog && (
        <AllocationDialog
          // a new window for each allocation, so its values start fresh
          key={shownDialog.allocation?.id ?? `new-${shownDialog.userId ?? ""}`}
          open={Boolean(dialog)}
          projectId={projectId}
          people={people}
          allocation={shownDialog.allocation ?? null}
          userId={shownDialog.userId ?? null}
          task={task}
          onClose={closeDialog}
          onSaved={saved}
        />
      )}
      {shownRemoving && (
        <ConfirmDialog
          open={Boolean(removing)}
          tone="danger"
          title="Remove allocation?"
          message={deleteAllocationQuestion(shownRemoving)}
          confirmLabel="Remove"
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmRemove}
          onClose={() => {
            setRemoving(null);
            remove.clearError();
          }}
        />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={notice?.severity === "warning" ? 9000 : 4000} onClose={() => setNotice(null)}>
        {notice ? (
          <Alert severity={notice.severity} variant="filled" onClose={() => setNotice(null)} sx={{ maxWidth: 520 }}>
            {notice.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  );

  return {
    allocate: (userId = null) => setDialog({ userId }),
    edit: (allocation) => setDialog({ allocation }),
    remove: (allocation) => setRemoving(allocation),
    elements,
  };
};
