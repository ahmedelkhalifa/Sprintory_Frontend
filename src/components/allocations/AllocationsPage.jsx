import { useState } from "react";
import { Link as RouterLink, useLocation, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Link, Paper, Stack, Tooltip, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AddIcon from "@mui/icons-material/Add";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import LoadState from "../general/LoadState";
import PageMessage from "./PageMessage";
import PersonAllocationCard from "./PersonAllocationCard";
import { useAllocationActions } from "./useAllocationActions";
import { listAllocations } from "../../api/allocationsApi";
import { useAsync } from "../../hooks/useAsync";
import { PERMISSIONS } from "../../constants/projects";
import { can } from "../../utils/project";
import { reveal } from "../../theme/motion";
import {
  ALLOCATION_ERROR_MESSAGES,
  allocationUserParam,
  allocationsPath,
  visiblePeople,
} from "../../utils/allocation";
import { canSeeWorkload, isFromWorkload, workloadPath } from "../../utils/workload";

// The Allocations page (R20, PMP-52, §7.2): its own url `…/projects/:projectId/allocations`, not a project tab,
// opened from the Overview's Team capacity card. One row per member who can be allocated (`scope: "ALL"`), or only the
// caller's own, read-only, as "My allocations" (`scope: "OWN"`). `?user=7` shows one person, expanded. Allocate,
// Edit and Delete follow the response's `canManage` (ALLOCATION_MANAGE, a writable project and workspace).
// Opened from the Workload page (rebalancing, PMP-53), it leads back there instead of to the Overview.
const AllocationsPage = ({ workspace, project, onBack }) => {
  const location = useLocation();
  const fromWorkload = isFromWorkload(location.state);
  const [searchParams, setSearchParams] = useSearchParams();
  const onlyUser = allocationUserParam(searchParams.get("user"));
  const [expanded, setExpanded] = useState(() => new Set());
  const state = useAsync((signal) => listAllocations(project.id, signal), [project.id], {
    fallback: "Couldn't load the allocations. Please try again.",
    messages: ALLOCATION_ERROR_MESSAGES,
  });
  const data = state.data;
  const people = data?.people ?? [];
  const canManage = Boolean(data?.canManage);
  const actions = useAllocationActions({ projectId: project.id, people, onChanged: state.reload });

  if (state.errorCode === "RESOURCE_NOT_FOUND") {
    return <PageMessage title="Project not found" text="It doesn't exist, or you don't have access to it anymore." onBack={onBack} />;
  }
  if (state.errorCode === "ACCESS_DENIED") {
    return <PageMessage title="No allocations to show" text="Viewers don't see allocations in this project." onBack={onBack} />;
  }

  const own = data?.scope === "OWN";
  const shown = visiblePeople(people, onlyUser);
  // the caller's own row, or the one person asked for, starts open; a click flips any row
  const isOpen = (userId) => (own || onlyUser === userId) !== expanded.has(userId);
  const toggle = (userId) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  // may manage but can't now: the project was completed or archived, or the workspace archived
  const readOnly = data && !canManage && can(project, PERMISSIONS.ALLOCATION_MANAGE);

  return (
    <Stack spacing={2.5}>
      <Box>
        {fromWorkload ? (
          <Button
            size="small"
            color="inherit"
            startIcon={<ArrowBackIcon />}
            component={RouterLink}
            to={workloadPath(workspace, project)}
            sx={{ mb: 1 }}
          >
            Back to Workload
          </Button>
        ) : (
          <Button size="small" color="inherit" startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ mb: 1 }}>
            Back to Overview
          </Button>
        )}
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
              {own ? "My allocations" : "Allocations"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {own
                ? "Your planned share of full time in this project and its tasks. Read-only."
                : "The planned share of each person's full time in this project, and for its tasks."}
            </Typography>
          </Box>
          {/* workload is stricter than allocations (PMP-53): a workspace admin outside the project can manage
              allocations here but can't see workload */}
          {canSeeWorkload(project) ? (
            <Button variant="outlined" startIcon={<InsightsOutlinedIcon />} component={RouterLink} to={workloadPath(workspace, project)}>
              Workload
            </Button>
          ) : (
            <Tooltip title="Workload is for the project's members only">
              <span>
                <Button variant="outlined" startIcon={<InsightsOutlinedIcon />} disabled>
                  Workload
                </Button>
              </span>
            </Tooltip>
          )}
          {canManage && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => actions.allocate()} disabled={people.length === 0}>
              Allocate
            </Button>
          )}
        </Box>
      </Box>

      {readOnly && (
        <Alert severity="info" icon={<LockOutlinedIcon fontSize="inherit" />}>
          This project or its workspace is read-only, so allocations can be read but not changed.
        </Alert>
      )}
      {onlyUser != null && data && (
        <Alert severity="info">
          Showing one person.{" "}
          <Link
            component={RouterLink}
            to={allocationsPath(workspace, project)}
            onClick={(event) => {
              event.preventDefault();
              // keep the router state, so Back to Workload stays
              setSearchParams({}, { state: location.state });
            }}
          >
            Show everyone
          </Link>
        </Alert>
      )}

      {data && shown.length > 0 ? (
        // one card per person
        <Stack component="ul" spacing={1.5} aria-label={own ? "My allocations" : "People and their allocations"} sx={{ m: 0, p: 0, ...reveal(0) }}>
          {shown.map((person) => (
            <PersonAllocationCard
              key={person.user.id}
              workspace={workspace}
              project={project}
              person={person}
              today={data.today}
              canManage={canManage}
              expanded={isOpen(person.user.id)}
              onToggle={() => toggle(person.user.id)}
              actions={actions}
            />
          ))}
        </Stack>
      ) : (
        <Paper elevation={0} sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
          {!data ? (
            <LoadState loading={!state.error} error={state.error} onRetry={state.reload} rows={5} />
          ) : (
            <Typography color="text.secondary" sx={{ p: 3, textAlign: "center", ...reveal(0) }}>
              {onlyUser != null ? "This person has no row here: they aren't a member who can be allocated." : "No one in this project can be allocated yet."}
            </Typography>
          )}
        </Paper>
      )}
      {actions.elements}
    </Stack>
  );
};

export default AllocationsPage;
