import api from "./client";

// Slack integration (R28; backend slack-docs.md §2-3). Everyone who can open the project reads the settings; every
// change needs INTEGRATION_MANAGE and a writable project (the settings' `canManage`). The webhook URL and Slack's
// tokens stay on the backend: no answer ever has them.
const slackPath = (projectId) => `/projects/${projectId}/integrations/slack`;
const channelPath = (projectId, connectionId) => `${slackPath(projectId)}/channels/${connectionId}`;

// 3.1 { configured, canManage, channels }
export const getSlackSettings = (projectId, signal) => api.get(slackPath(projectId), { signal }).then((res) => res.data);

// 3.2 { authorizeUrl, state }: the backend makes the state (single use, 10 minutes)
export const authorizeSlack = (projectId) => api.post(`${slackPath(projectId)}/authorize`).then((res) => res.data);

// 3.3 exchanges Slack's one-time `code`; answers the new channel, or the refreshed one when it was connected before
export const completeSlackAuthorization = (projectId, { code, state }) =>
  api.post(`${slackPath(projectId)}/callback`, { code, state }).then((res) => res.data);

// 3.4 uses up the state of an attempt that Slack ended with an error, without connecting anything
export const cancelSlackAuthorization = (projectId, state) => api.post(`${slackPath(projectId)}/cancel`, { state });

// 3.5 the five event switches, always, and file sync when the channel has it (slackSwitchRequest); answers the channel.
// Turning file sync on for a channel that can't take files: 409 SLACK_FILE_SYNC_UNAVAILABLE, and no switch changes
export const updateSlackSwitches = (projectId, connectionId, switches) =>
  api.patch(channelPath(projectId, connectionId), switches).then((res) => res.data);

// 3.6 messages already in Slack stay there
export const disconnectSlackChannel = (projectId, connectionId) => api.delete(channelPath(projectId, connectionId));

// 3.7 answers only once Slack accepted the message
export const sendSlackTest = (projectId, connectionId) => api.post(`${channelPath(projectId, connectionId)}/test`);
