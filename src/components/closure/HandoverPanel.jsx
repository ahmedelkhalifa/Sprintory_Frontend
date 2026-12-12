import { Alert, Box, Button, LinearProgress, Stack, Typography } from "@mui/material";
import FolderZipOutlinedIcon from "@mui/icons-material/FolderZipOutlined";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import SectionCard from "../general/SectionCard";
import ToneChip from "../general/ToneChip";
import { useHandoverExports } from "./useHandoverExports";
import { canRequestHandover, formatBytes, handoverView } from "../../utils/closure";
import { isProjectArchived } from "../../utils/project";

const when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "");

// Handover export (PMP-186): a ZIP with the closure summary, tasks, comments and history and the attachments, built in
// the background and kept for 7 days. For the Project Manager (and admins) who are members of the project; the
// backend checks it again. `summaryId` is the latest closure summary: only its packages count.
const HandoverPanel = ({ project, summaryId }) => {
  const completed = canRequestHandover(project);
  const exports = useHandoverExports(project, { enabled: completed });
  const view = handoverView(exports.jobs ?? [], summaryId);
  const { pending, ready, last } = view;

  let body;
  if (!completed) {
    body = (
      <Alert severity="info">
        {isProjectArchived(project)
          ? "Packages can only be built and downloaded while the project is completed. Restore the project first."
          : "The handover export is only available for a completed project."}
      </Alert>
    );
  } else if (exports.loading) {
    body = <LinearProgress aria-label="Loading packages" />;
  } else if (!exports.jobs) {
    body = (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={exports.reload}>Try again</Button>}>
        {exports.error}
      </Alert>
    );
  } else if (pending) {
    body = (
      <Stack spacing={1.5}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>Building the package…</Typography>
          <ToneChip tag label={pending.status === "RUNNING" ? "Running" : "Queued"} tone="primary.main" />
        </Box>
        <LinearProgress aria-label="Building the handover package" />
        <Typography variant="body2" color="text.secondary">
          You can leave this page: you'll be notified when it's ready.
        </Typography>
      </Stack>
    );
  } else if (ready) {
    body = (
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography sx={{ fontWeight: 600 }}>
          Package ready{ready.sizeBytes != null && ` · ${formatBytes(ready.sizeBytes)}`}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {ready.expiresAt ? `The download link expires on ${when(ready.expiresAt)}.` : "It expires 7 days after it was built."}
        </Typography>
        <Button
          variant="contained"
          startIcon={<DownloadOutlinedIcon />}
          loading={exports.downloadingId === ready.id}
          onClick={() => exports.download(ready)}
        >
          Download ZIP
        </Button>
      </Stack>
    );
  } else {
    body = (
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        {last?.status === "FAILED" && (
          <Alert severity="error" sx={{ alignSelf: "stretch" }}>
            The last export failed{last.error ? `: ${last.error}` : "."} You can request another one.
          </Alert>
        )}
        {last?.status === "EXPIRED" && (
          <Alert severity="info" sx={{ alignSelf: "stretch" }}>
            The last package expired. Request a new one to download the project again.
          </Alert>
        )}
        <Typography variant="body2" color="text.secondary">
          The ZIP has the closure summary (printable HTML and JSON), the tasks (CSV and JSON), comments and history, and the
          attachments. It is built in the background, and the download link works for 7 days.
        </Typography>
        <Button variant="contained" startIcon={<FolderZipOutlinedIcon />} loading={exports.requesting} onClick={exports.request}>
          Request export
        </Button>
      </Stack>
    );
  }

  return (
    <SectionCard title="Handover export">
      <Box sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          {body}
          {completed && exports.error && exports.jobs && <Alert severity="warning">{exports.error}</Alert>}
          {exports.actionError && <Alert severity="error">{exports.actionError}</Alert>}
        </Stack>
      </Box>
    </SectionCard>
  );
};

export default HandoverPanel;
