import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import ReplayOutlinedIcon from "@mui/icons-material/ReplayOutlined";
import { can, isProjectReadOnly, projectStatus } from "../../utils/project";
import { PERMISSIONS, PROJECT_STATUS } from "../../constants/projects";

// The project actions this user may use, by permission and status (PMP-63). Shared by the ⋮ menu in the projects list
// and the "Project settings" menu on the project page, so both always agree:
// - Edit: EDIT_SETTINGS, while the project is writable;
// - Complete: ACTIVE -> COMPLETED; Reopen: COMPLETED -> ACTIVE;
// - Archive: ACTIVE or COMPLETED; Restore: ARCHIVED -> where it came from.
// All but Edit need ARCHIVE_PROJECT. Project deletion doesn't exist. The backend refuses anything else anyway (and an
// active sprint blocks Complete and Archive with its own message), so hiding is only for usability.
export const projectActionsFor = (project) => {
  const status = projectStatus(project);
  const mayManage = can(project, PERMISSIONS.ARCHIVE_PROJECT);
  return [
    !isProjectReadOnly(project) && can(project, PERMISSIONS.EDIT_SETTINGS) && { action: "edit", label: "Edit", Icon: EditOutlinedIcon },
    status === PROJECT_STATUS.ACTIVE && mayManage && { action: "complete", label: "Complete project", Icon: TaskAltOutlinedIcon },
    status === PROJECT_STATUS.COMPLETED && mayManage && { action: "reopen", label: "Reopen project", Icon: ReplayOutlinedIcon },
    status !== PROJECT_STATUS.ARCHIVED && mayManage && { action: "archive", label: "Archive", Icon: ArchiveOutlinedIcon },
    status === PROJECT_STATUS.ARCHIVED && mayManage && { action: "restore", label: "Restore", Icon: UnarchiveOutlinedIcon },
  ].filter(Boolean);
};
