import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import PersonRemoveOutlinedIcon from "@mui/icons-material/PersonRemoveOutlined";
import ConfirmDialog from "../general/ConfirmDialog";
import LoadState from "../general/LoadState";
import Pager from "../general/Pager";
import SearchField from "../general/SearchField";
import NameDialog from "../workspace/NameDialog";
import AddTeamMembersDialog from "./AddTeamMembersDialog";
import TeamMemberRow from "./TeamMemberRow";
import TeamMenu from "./TeamMenu";
import { getTeam, listTeamMembers, removeTeamMember, renameTeam } from "../../api/teamsApi";
import { useAuth } from "../../context/AuthContext";
import { useAsync } from "../../hooks/useAsync";
import { useLatched } from "../../hooks/useLatched";
import { usePagedList } from "../../hooks/usePagedList";
import { useSubmit } from "../../hooks/useSubmit";
import { memberLabel } from "../../utils/people";
import { reveal } from "../../theme/motion";

// a shorter list is read at a glance
const SEARCH_FROM = 9;
const TEAM_ERRORS = { RESOURCE_NOT_FOUND: "This team was deleted, or you're not in it." };

// The open team, right on the page: its name and size with the actions, then its people. Mount it with the team's id as
// the key. `name` (from the list) shows until the team itself has loaded, `size` comes from useTeamSizes.
// onRenamed() and onMembersChanged() keep the list beside it right, onDelete(team) opens the page's confirmation (this
// panel is gone once the team is), notify(text) shows a snackbar.
const TeamPanel = ({ teamId, name, size, canManage, onRenamed, onMembersChanged, onDelete, notify }) => {
  const { user } = useAuth();
  const team = useAsync((signal) => getTeam(teamId, signal), [teamId], {
    fallback: "Couldn't load this team. Please try again.",
    messages: TEAM_ERRORS,
  });
  const members = usePagedList((params, signal) => listTeamMembers(teamId, params, signal), [teamId], {
    fallback: "Couldn't load the people in this team. Please try again.",
  });
  // which window is open: { type: "rename" | "add" } or { type: "remove", member }
  const [dialog, setDialog] = useState(null);
  const shown = useLatched(dialog);
  const remove = useSubmit();

  // once there, the search stays: it must not disappear while its own results load
  const [searchable, setSearchable] = useState(false);
  if (!searchable && members.total >= SEARCH_FROM) setSearchable(true);

  if (team.error) return <LoadState error={team.error} onRetry={team.reload} px={0} />;

  const title = team.data?.name ?? name;
  const query = members.search.trim();
  const closeDialog = () => setDialog(null);
  const changed = (text) => {
    closeDialog();
    members.reload();
    onMembersChanged();
    notify(text);
  };

  const confirmRemove = async () => {
    const { member } = dialog;
    const { ok } = await remove.run(() => removeTeamMember(teamId, member.userId));
    if (ok) changed(`${memberLabel(member)} is no longer in ${title}.`);
  };

  return (
    <Box component="section" aria-label={title} sx={{ containerType: "inline-size", minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5, minHeight: 34, mb: 2 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1.5, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {size !== undefined && (
            <Typography sx={{ color: "text.secondary" }}>
              {size} {size === 1 ? "person" : "people"}
            </Typography>
          )}
        </Box>
        {canManage && team.data && (
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button variant="outlined" startIcon={<PersonAddAlt1OutlinedIcon />} onClick={() => setDialog({ type: "add" })}>
              Add people
            </Button>
            <TeamMenu teamName={title} onRename={() => setDialog({ type: "rename" })} onDelete={() => onDelete(team.data)} />
          </Box>
        )}
      </Box>

      {searchable && (
        <SearchField value={members.search} onChange={members.setSearch} placeholder="Search by name or email" sx={{ mb: 1.5 }} />
      )}

      <LoadState loading={members.loading} error={members.error} onRetry={members.reload} px={0}>
        {members.items.length === 0 ? (
          <Typography sx={{ py: 2, borderTop: 1, borderColor: "divider", color: "text.secondary" }}>
            {query && `No one matches "${query}".`}
            {!query && (canManage ? "No one is in this team yet. Add people from the workspace." : "No one is in this team yet.")}
          </Typography>
        ) : (
          <Box sx={reveal(0)}>
            <Box component="ul" aria-label={`People in ${title}`} sx={{ m: 0, p: 0, listStyle: "none", borderTop: 1, borderColor: "divider" }}>
              {members.items.map((member) => (
                <TeamMemberRow
                  key={member.userId}
                  member={member}
                  isYou={member.userId === user?.id}
                  onRemove={canManage ? (person) => setDialog({ type: "remove", member: person }) : undefined}
                />
              ))}
            </Box>
            {members.totalPages > 1 && (
              <Pager
                page={members.page}
                size={members.size}
                total={members.total}
                totalPages={members.totalPages}
                shown={members.items.length}
                noun="person"
                nounPlural="people"
                onPageChange={members.setPage}
                sx={{ px: 0, border: 0 }}
              />
            )}
          </Box>
        )}
      </LoadState>

      {shown?.type === "rename" && (
        <NameDialog
          open={dialog?.type === "rename"}
          title="Rename team"
          label="Team name"
          initialName={title}
          submitLabel="Save"
          onClose={closeDialog}
          onSubmit={async (next) => {
            await renameTeam(teamId, next);
            team.reload();
            onRenamed();
          }}
        />
      )}
      {shown?.type === "add" && (
        <AddTeamMembersDialog
          open={dialog?.type === "add"}
          team={team.data}
          onClose={closeDialog}
          onAdded={(count) => changed(`${count} ${count === 1 ? "person" : "people"} added to ${title}.`)}
        />
      )}
      {shown?.type === "remove" && (
        <ConfirmDialog
          open={dialog?.type === "remove"}
          title={`Remove ${memberLabel(shown.member)}?`}
          message={`They leave ${title}. They stay in the workspace and in their projects.`}
          confirmLabel="Remove"
          tone="danger"
          Icon={PersonRemoveOutlinedIcon}
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmRemove}
          onClose={() => {
            closeDialog();
            remove.clearError();
          }}
        />
      )}
    </Box>
  );
};

export default TeamPanel;
