import { Stack } from "@mui/material";
import GitHubSettingsCard from "../../integrations/GitHubSettingsCard";
import ProjectCalendarCard from "../../integrations/ProjectCalendarCard";
import SlackSettingsCard from "../../integrations/SlackSettingsCard";
import { useWorkspaceAccess } from "../../../hooks/useResourceAccess";

// Settings > Integrations (R28, PMP-58 / PMP-59): GitHub repositories, Slack channels and the caller's own calendar feed
// of this project. Everyone who can open the project sees it (integrations-docs.md §1, slack-docs.md §1); each card
// decides its own buttons.
const IntegrationsSection = ({ project, returnTo }) => {
  const { workspace } = useWorkspaceAccess();
  return (
    <Stack spacing={2.5}>
      <GitHubSettingsCard key={`github-${project.id}`} project={project} returnTo={returnTo} />
      <SlackSettingsCard key={`slack-${project.id}`} project={project} returnTo={returnTo} />
      <ProjectCalendarCard key={`calendar-${project.id}`} project={project} workspace={workspace} />
    </Stack>
  );
};

export default IntegrationsSection;
