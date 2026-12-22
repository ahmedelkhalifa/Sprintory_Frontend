import { useState } from "react";
import { Box, MenuItem, Tab, Tabs, TextField } from "@mui/material";
import SectionCard from "../../general/SectionCard";
import SummaryPanel from "./SummaryPanel";
import { useSummary } from "./useSummary";
import { useAsync } from "../../../hooks/useAsync";
import { listAllEndedSprints, listSprints } from "../../../api/sprintsApi";
import { summaryKindsFor, summarySprints } from "../../../utils/summary";

// the sprints a summary can be about: the active one and every ended one (planned sprints have nothing to tell yet)
const loadSummarySprints = async (projectId, signal) => {
  const [open, ended] = await Promise.all([listSprints(projectId, signal), listAllEndedSprints(projectId, signal)]);
  return summarySprints([...(open ?? []), ...(ended ?? [])]);
};

// The Assistant page's Summaries (PMP-199 §14.10): Project, Sprint (Scrum) and Weekly as tabs over one panel. The
// same latest summary for every member; reading one costs nothing, only Generate asks the model. A new `version` loads the
// sprints again (the assistant started or closed one)
const SummariesSection = ({ project, version = 0 }) => {
  const kinds = summaryKindsFor(project.template);
  const [kindId, setKindId] = useState(kinds[0].id);
  const kind = kinds.find((k) => k.id === kindId) ?? kinds[0];
  const isSprint = kind.id === "SPRINT";

  const sprints = useAsync((signal) => loadSummarySprints(project.id, signal), [project.id, version], {
    enabled: isSprint,
    fallback: "Couldn't load the sprints.",
  });
  const [picked, setPicked] = useState(null);
  const sprintList = sprints.data ?? [];
  // the picked sprint while it's still offered, else the active (or latest ended) one
  const sprintId = sprintList.some((s) => s.id === picked) ? picked : (sprintList[0]?.id ?? null);

  const state = useSummary({ projectId: project.id, kind: kind.id, sprintId: isSprint ? sprintId : null });

  const waiting = sprints.error
    ? sprints.error
    : sprints.data && sprintList.length === 0
      ? "No sprint has started yet, so there's nothing to summarize."
      : "Loading sprints…";

  return (
    <SectionCard
      title="Summaries"
      toolbar={
        <Tabs
          value={kind.id}
          onChange={(_, value) => setKindId(value)}
          aria-label="Summary kind"
          variant="scrollable"
          scrollButtons={false}
          sx={{ minHeight: 36, "& .MuiTab-root": { minHeight: 36, py: 0 } }}
        >
          {kinds.map((k) => (
            <Tab key={k.id} value={k.id} label={k.label} id={`summary-tab-${k.id}`} aria-controls="summary-panel" />
          ))}
        </Tabs>
      }
    >
      <Box role="tabpanel" id="summary-panel" aria-labelledby={`summary-tab-${kind.id}`}>
        {isSprint && sprintList.length > 0 && (
          <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: 2 }}>
            <TextField
              select
              size="small"
              label="Sprint"
              value={sprintId ?? ""}
              onChange={(event) => setPicked(Number(event.target.value))}
              sx={{ minWidth: 240, maxWidth: "100%" }}
            >
              {sprintList.map((sprint) => (
                <MenuItem key={sprint.id} value={sprint.id}>
                  {sprint.name}
                  {sprint.status === "ACTIVE" ? " (active)" : ""}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        )}
        <SummaryPanel state={state} kind={kind.id} projectName={project.name} waiting={waiting} />
      </Box>
    </SectionCard>
  );
};

export default SummariesSection;
