import { useMemo } from "react";
import PeoplePickerDialog from "../general/PeoplePickerDialog";
import { addTeamMembers, listTeamMembers } from "../../api/teamsApi";
import { useAsync } from "../../hooks/useAsync";

const ERRORS = {
  // someone left the workspace in the meantime
  BAD_REQUEST: "Someone you picked is no longer in this workspace. Search again and retry.",
};

// "Add people" window of a team. Who is in it already shows greyed out: the first 100 (the backend's largest page). Past
// that, or if they don't load, the backend skips them.
const AddTeamMembersDialog = ({ open = true, team, onClose, onAdded }) => {
  const current = useAsync((signal) => listTeamMembers(team.id, { size: 100 }, signal), [team.id]);
  const existingIds = useMemo(() => new Set(current.data?.content.map((member) => member.userId)), [current.data]);

  return (
    <PeoplePickerDialog
      open={open}
      title={`Add people to ${team.name}`}
      text="Pick people from the workspace. This doesn't add them to the team's projects."
      workspaceId={team.workspaceId}
      existingIds={existingIds}
      existingText="Already in this team"
      errors={ERRORS}
      add={(userIds) => addTeamMembers(team.id, userIds)}
      onClose={onClose}
      onAdded={onAdded}
    />
  );
};

export default AddTeamMembersDialog;
