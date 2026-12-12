import { useImperativeHandle, useState } from "react";
import AddPeopleDialog from "./AddPeopleDialog";
import AddTeamDialog from "./AddTeamDialog";
import RemoveMemberDialog from "./RemoveMemberDialog";
import ProjectRolesDialog from "./ProjectRolesDialog";
import EditProjectDialog from "./EditProjectDialog";
import ProjectStatusDialog from "./ProjectStatusDialog";
import CreateTaskDialog from "../tasks/CreateTaskDialog";
import { useLatched } from "../../hooks/useLatched";

const LIFECYCLE_ACTIONS = ["complete", "reopen", "archive", "restore"];

// The project page's windows: create-task / add-people / add-team / remove (+ member) / roles (+ member) / edit /
// complete / reopen / archive / restore. Which one is open is this component's own state, so opening or closing one only
// renders this, not the header and the whole tab (which would hold the click and stall the window's motion).
// `ref` gets `{ open(dialog), close() }`. After a change it closes, then tells the page: `onChanged()`,
// `onTaskCreated(task)`, `onStatusChanged()`; `onStale()` when the project's state had already changed elsewhere.
const ProjectDialogs = ({ ref, project, onChanged, onTaskCreated, onStatusChanged, onStale }) => {
  const [dialog, setDialog] = useState(null);
  // rendered from `shown` (kept a moment after closing, so the window can play its close), open from `dialog`
  const shown = useLatched(dialog);
  const isOpen = (type) => dialog?.type === type;

  useImperativeHandle(ref, () => ({ open: setDialog, close: () => setDialog(null) }), []);
  const close = () => setDialog(null);
  const changed = () => {
    close();
    onChanged();
  };
  const created = (task) => {
    close();
    onTaskCreated(task);
  };
  const statusChanged = () => {
    close();
    onStatusChanged();
  };

  return (
    <>
      {shown?.type === "create-task" && (
        <CreateTaskDialog open={isOpen("create-task")} project={project} onClose={close} onCreated={created} />
      )}
      {shown?.type === "add-people" && (
        <AddPeopleDialog open={isOpen("add-people")} project={project} onClose={close} onAdded={changed} />
      )}
      {shown?.type === "add-team" && (
        <AddTeamDialog open={isOpen("add-team")} project={project} onClose={close} onAdded={changed} />
      )}
      {shown?.type === "remove" && (
        <RemoveMemberDialog open={isOpen("remove")} project={project} member={shown.member} onClose={close} onRemoved={changed} />
      )}
      {shown?.type === "roles" && (
        <ProjectRolesDialog open={isOpen("roles")} project={project} member={shown.member} onClose={close} onSaved={changed} />
      )}
      {shown?.type === "edit" && (
        <EditProjectDialog open={isOpen("edit")} project={project} onClose={close} onSaved={changed} />
      )}
      {LIFECYCLE_ACTIONS.includes(shown?.type) && (
        <ProjectStatusDialog
          open={isOpen(shown.type)}
          action={shown.type}
          project={project}
          onClose={close}
          onDone={statusChanged}
          onStale={onStale}
        />
      )}
    </>
  );
};

export default ProjectDialogs;
