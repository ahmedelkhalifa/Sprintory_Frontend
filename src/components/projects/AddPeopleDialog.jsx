import PeoplePickerDialog from "../general/PeoplePickerDialog";
import { addProjectMembers } from "../../api/projectsApi";
import { PROJECT_ERROR_MESSAGES } from "../../constants/projects";

const ERRORS = {
  ...PROJECT_ERROR_MESSAGES,
  // projects-docs.md §5.3: someone left the workspace in the meantime
  BAD_REQUEST: "Someone you picked is no longer in this workspace. Search again and retry.",
};

// "Add people" window of a project: people of the workspace join it as Members.
const AddPeopleDialog = ({ open = true, project, onClose, onAdded }) => (
  <PeoplePickerDialog
    open={open}
    title={`Add people to ${project.name}`}
    text={`Pick people from the workspace. They join as ${project.template === "SCRUM" ? "Developers" : "Members"}.`}
    workspaceId={project.workspaceId}
    errors={ERRORS}
    add={(userIds) => addProjectMembers(project.id, userIds)}
    onClose={onClose}
    onAdded={() => onAdded()}
  />
);

export default AddPeopleDialog;
