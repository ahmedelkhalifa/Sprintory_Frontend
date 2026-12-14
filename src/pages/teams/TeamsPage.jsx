import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Snackbar, Typography, useMediaQuery } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PageLayout from "../../components/layouts/PageLayout";
import PageHeader from "../../components/general/PageHeader";
import ConfirmDialog from "../../components/general/ConfirmDialog";
import LoadState from "../../components/general/LoadState";
import Pager from "../../components/general/Pager";
import SearchField from "../../components/general/SearchField";
import NameDialog from "../../components/workspace/NameDialog";
import TeamList from "../../components/teams/TeamList";
import TeamPanel from "../../components/teams/TeamPanel";
import { createTeam, deleteTeam, listTeams } from "../../api/teamsApi";
import { useLatched } from "../../hooks/useLatched";
import { usePagedList } from "../../hooks/usePagedList";
import { useSubmit } from "../../hooks/useSubmit";
import { useTeamSizes } from "../../hooks/useTeamSizes";
import { useWorkspaceAccess } from "../../hooks/useResourceAccess";
import { isWorkspaceAdmin, isWorkspaceArchived, parseWorkspaceId } from "../../utils/workspace";
import { reveal } from "../../theme/motion";

// a shorter list is read at a glance
const SEARCH_FROM = 9;

// /workspaces/:workspaceSlug/teams: WorkspaceAccessGuard has loaded the workspace (and remounts this page when the
// workspace changes). The teams on the left, the open one (?team=<id>, the first without it) beside them. On a phone
// it's one or the other: the list, then the team with a way back. A workspace member only gets their own teams.
const TeamsPage = () => {
  const { workspace } = useWorkspaceAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const compact = useMediaQuery((theme) => theme.breakpoints.down("md"));
  const isAdmin = isWorkspaceAdmin(workspace);
  const archived = isWorkspaceArchived(workspace);
  const canManage = isAdmin && !archived;

  const teams = usePagedList((params, signal) => listTeams(workspace.id, params, signal), [workspace.id], {
    fallback: "Couldn't load the teams. Please try again.",
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const shownDeleteTarget = useLatched(deleteTarget);
  const remove = useSubmit();
  const [notice, setNotice] = useState("");

  // the first team opens by itself beside the list, and stays open while the list is searched
  const [firstId, setFirstId] = useState(null);
  if (firstId === null && teams.items.length > 0) setFirstId(teams.items[0].id);
  // a link (the search's) can open a team that isn't on the loaded page of the list
  const linkedId = parseWorkspaceId(searchParams.get("team"));
  const openId = linkedId ?? (compact ? null : firstId);

  // once there, the search stays: it must not disappear while its own results load
  const [searchable, setSearchable] = useState(false);
  if (!searchable && teams.total >= SEARCH_FROM) setSearchable(true);

  const listedIds = teams.items.map((team) => team.id);
  const [sizes, refreshSize] = useTeamSizes(openId && !listedIds.includes(openId) ? [...listedIds, openId] : listedIds);

  const query = teams.search.trim();
  const noTeams = !teams.loading && !teams.error && teams.items.length === 0 && !query && !openId;

  const confirmDelete = async () => {
    const { ok } = await remove.run(() => deleteTeam(deleteTarget.id));
    if (!ok) return;
    setNotice(`${deleteTarget.name} was deleted.`);
    setDeleteTarget(null);
    setFirstId(null);
    setSearchParams({}, { replace: true });
    teams.reload();
  };

  const createButton = (
    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
      Create team
    </Button>
  );

  const list = (
    <Box component="nav" aria-label="Teams" sx={{ minWidth: 0 }}>
      {searchable && (
        <SearchField value={teams.search} onChange={teams.setSearch} placeholder="Search teams" sx={{ width: "100%", mb: 1.5 }} />
      )}
      <LoadState loading={teams.loading} error={teams.error} onRetry={teams.reload} px={0} avatar={false}>
        {teams.items.length === 0 ? (
          <Typography sx={{ px: { md: 1.5 }, py: 1, color: "text.secondary" }}>
            {query ? `No teams match "${query}".` : "No teams yet."}
          </Typography>
        ) : (
          <Box sx={reveal(0)}>
            <TeamList teams={teams.items} sizes={sizes} openId={openId} replace={!compact} />
            {teams.totalPages > 1 && (
              <Pager
                page={teams.page}
                size={teams.size}
                total={teams.total}
                totalPages={teams.totalPages}
                shown={teams.items.length}
                noun="team"
                onPageChange={teams.setPage}
                sx={{ px: { xs: 0, md: 1.5 }, border: 0 }}
              />
            )}
          </Box>
        )}
      </LoadState>
    </Box>
  );

  const panel = openId && (
    <TeamPanel
      key={openId}
      teamId={openId}
      name={teams.items.find((team) => team.id === openId)?.name}
      size={sizes[openId]}
      canManage={canManage}
      onRenamed={teams.reload}
      onMembersChanged={() => refreshSize(openId)}
      onDelete={setDeleteTarget}
      notify={setNotice}
    />
  );

  let content;
  if (noTeams) {
    content = (
      <Box sx={{ display: "grid", justifyItems: "start", gap: 2, ...reveal(0) }}>
        <Typography sx={{ maxWidth: "60ch", color: "text.secondary" }}>
          {isAdmin
            ? "No teams yet. Group the people who work together, then add the whole team to a project at once."
            : "You're not in any team yet. A workspace admin adds people to teams."}
        </Typography>
        {canManage && createButton}
      </Box>
    );
  } else if (compact) {
    content = openId ? (
      <>
        <Button component={RouterLink} to={{ search: "" }} startIcon={<ArrowBackIcon />} color="inherit" sx={{ ml: -1, mb: 1.5 }}>
          All teams
        </Button>
        {panel}
      </>
    ) : (
      list
    );
  } else {
    content = (
      <Box sx={{ display: "grid", gridTemplateColumns: "clamp(220px, 24%, 300px) minmax(0, 1fr)", columnGap: 4, alignItems: "start" }}>
        {list}
        <Box sx={{ alignSelf: "stretch", minWidth: 0, pl: 4, borderLeft: 1, borderColor: "divider" }}>{panel}</Box>
      </Box>
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title="Teams"
        subtitle="Groups of people you can add to a project in one go."
        // on a phone an open team has its own actions, right under this
        actions={canManage && !noTeams && !(compact && openId) && createButton}
      />

      {archived && (
        <Alert severity="info" sx={{ mb: 3 }}>
          This workspace is archived. Teams are read-only.
        </Alert>
      )}

      {content}

      <NameDialog
        open={createOpen}
        title="Create team"
        label="Team name"
        onClose={() => setCreateOpen(false)}
        onSubmit={async (name) => {
          const team = await createTeam(workspace.id, name);
          // open it, ready for its first people; a search may not match it
          teams.setSearch("");
          teams.reload();
          setSearchParams({ team: team.id }, { replace: !compact });
        }}
      />
      {shownDeleteTarget && (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title={`Delete ${shownDeleteTarget.name}?`}
          message="The team can't be brought back. Its people stay in the workspace and in their projects."
          confirmLabel="Delete team"
          tone="danger"
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmDelete}
          onClose={() => {
            setDeleteTarget(null);
            remove.clearError();
          }}
        />
      )}
      <Snackbar open={Boolean(notice)} autoHideDuration={4000} onClose={() => setNotice("")} message={notice} />
    </PageLayout>
  );
};

export default TeamsPage;
