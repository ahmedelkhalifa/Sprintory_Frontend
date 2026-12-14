import { Fragment } from "react";
import { Link as RouterLink } from "react-router-dom";
import { AvatarGroup, Box, Breadcrumbs, IconButton, Link, Tooltip, Typography } from "@mui/material";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import StatusChip from "../StatusChip";
import UserAvatar from "../../general/UserAvatar";
import { TEMPLATES } from "../../../constants/projects";
import { formatDate, fromNow } from "../../../utils/format";
import { isProjectActive, projectsPath } from "../../../utils/project";
import { workspacePath } from "../../../utils/workspace";
import { useWorkspaceAccess } from "../../../hooks/useResourceAccess";
import { hoverTransition, pressable } from "../../../theme/motion";

const CRUMB_SX = { color: "text.secondary", transition: hoverTransition("color"), "&:hover": { color: "text.primary" } };

// Top of the project page: where it is (workspace / Projects), the project's name with its key, template and age as
// one quiet line, and on the right the members' faces (a link to People and access), Invite, and the
// `actions` (Create task + the ⋯ menu). The description is in the Overview tab.
// `preview` is a PageResponse of the first members.
const ProjectOverviewHeader = ({ project, preview, peoplePath, canInvite, onInvite, actions }) => {
  const { workspace } = useWorkspaceAccess();
  const meta = [
    project.key && <span key="key">{project.key}</span>,
    project.template && <span key="template">{TEMPLATES[project.template]?.label ?? project.template} project</span>,
    project.createdAt && (
      <span key="created">
        Created{" "}
        <Box component="time" dateTime={project.createdAt} title={formatDate(project.createdAt)}>
          {fromNow(project.createdAt)}
        </Box>
      </span>
    ),
  ].filter(Boolean);
  const members = preview?.totalElements ?? 0;

  return (
    <Box sx={{ mb: 1.5 }}>
      <Breadcrumbs
        aria-label="Breadcrumb"
        sx={{ fontSize: 13, "& .MuiBreadcrumbs-separator": { mx: 0.75, color: "text.disabled" } }}
      >
        {workspace && (
          <Link component={RouterLink} to={workspacePath(workspace)} underline="none" sx={CRUMB_SX}>
            {workspace.name}
          </Link>
        )}
        <Link component={RouterLink} to={projectsPath(workspace)} underline="none" sx={CRUMB_SX}>
          Projects
        </Link>
      </Breadcrumbs>

      <Box
        sx={{
          mt: 0.5,
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: { md: "center" },
          justifyContent: "space-between",
          gap: { xs: 1, md: 2 },
        }}
      >
        {/* one compact row so the tab's content leads the page: the name (no tile, on the page edge with the
            breadcrumb and the tabs), then key · template beside it on the same baseline */}
        <Box
          sx={{ minWidth: 0, display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.25 }}
        >
          <Typography
            variant="h5"
            component="h1"
            // between the theme's h5 and h4: the one strong word in the compact row
            sx={{ overflowWrap: "anywhere", fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.25 }}
          >
            {project.name}
          </Typography>
          {!isProjectActive(project) && (
            <Box sx={{ alignSelf: "center", display: "inline-flex" }}>
              <StatusChip status={project.status} />
            </Box>
          )}
          {/* bare values with quiet dots between them, no "label:" words */}
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1 }}
          >
            {meta.map((item, i) => (
              <Fragment key={item.key}>
                {i > 0 && (
                  <Box component="span" aria-hidden sx={{ color: "text.disabled" }}>
                    ·
                  </Box>
                )}
                {item}
              </Fragment>
            ))}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, flexShrink: 0 }}>
          {/* the people, then a wider space (20px), then what can be done */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mr: 1, "&:empty": { display: "none" } }}>
            {members > 0 && (
              <Tooltip title="People and access">
                <Box
                  component={RouterLink}
                  to={peoplePath}
                  aria-label={`${members} ${members === 1 ? "member" : "members"}, open People and access`}
                  sx={{
                    display: "inline-flex",
                    p: 0.5,
                    borderRadius: 999,
                    textDecoration: "none", // a plain link would underline the initials
                    ...pressable(0.96),
                    "&:hover": { bgcolor: "action.hover" },
                    "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
                  }}
                >
                  <AvatarGroup
                    max={4}
                    total={members}
                    sx={{ "& .MuiAvatar-root": { width: 30, height: 30, fontSize: 12, borderColor: "background.paper" } }}
                  >
                    {preview.content.slice(0, 3).map((member) => (
                      <UserAvatar key={member.userId} user={member} size={30} />
                    ))}
                  </AvatarGroup>
                </Box>
              </Tooltip>
            )}
            {canInvite && (
              <Tooltip title="Invite members">
                <IconButton
                  aria-label="Invite members"
                  onClick={onInvite}
                  sx={{
                    // the usual "add a person" spot: a dashed ring the size of a face
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    border: 1,
                    borderStyle: "dashed",
                    borderColor: "text.disabled",
                    color: "text.secondary",
                    ...pressable(0.92, hoverTransition("background-color", "border-color", "color")),
                    "&:hover": { bgcolor: "action.hover", borderColor: "text.secondary", color: "text.primary" },
                  }}
                >
                  <PersonAddAlt1OutlinedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
          {actions}
        </Box>
      </Box>
    </Box>
  );
};

export default ProjectOverviewHeader;
