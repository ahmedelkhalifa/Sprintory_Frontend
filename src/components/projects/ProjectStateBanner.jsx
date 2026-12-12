import { Link as RouterLink } from "react-router-dom";
import { Alert, Link } from "@mui/material";
import { PERMISSIONS } from "../../constants/projects";
import { can, closurePath, hasClosureSummary, isProjectArchived, isProjectCompleted } from "../../utils/project";
import { isWorkspaceArchived } from "../../utils/workspace";
import { formatDate } from "../../utils/format";

// The note above a read-only project (PMP-63): the workspace is archived, or the project itself is completed /
// archived. Nothing for an active project. Texts from the backend (the archive reason) are plain React text.
const ProjectStateBanner = ({ workspace, project }) => {
  if (isWorkspaceArchived(workspace)) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        This workspace is archived. Projects are read-only.
      </Alert>
    );
  }

  const manager = can(project, PERMISSIONS.ARCHIVE_PROJECT);
  const summaryLink = hasClosureSummary(project) && can(project, PERMISSIONS.VIEW_WORK) && (
    <Link component={RouterLink} to={closurePath(workspace, project)} underline="always">
      Closure summary
    </Link>
  );

  if (isProjectCompleted(project)) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        This project is completed{project.closedAt ? ` (${formatDate(project.closedAt)})` : ""}, so it is read-only. You can
        still view everything and download files.{" "}
        {manager && "A Project Manager can reopen it from Project settings. "}
        {summaryLink}
      </Alert>
    );
  }

  if (isProjectArchived(project)) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        This project is archived{project.archiveReason ? `: ${project.archiveReason}` : ""}. It is read-only.{" "}
        {manager && "A Project Manager can restore it from Project settings. "}
        {summaryLink}
      </Alert>
    );
  }

  return null;
};

export default ProjectStateBanner;
