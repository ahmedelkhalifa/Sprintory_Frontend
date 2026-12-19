import api from "./client";

// the workspace's assistant settings and usage (ai-docs.md §11.8); all three are workspace-admin only
// (403 for members, 404 outside the workspace). The assistant itself is asked through the chat story's endpoints

// { enabled, monthlyTokenLimit, effectiveLimit, maximumLimit, usedTokens, serverLimitReached, available, month }
export const getAssistantSettings = (workspaceId, signal) =>
  api.get(`/workspaces/${workspaceId}/assistant`, { signal }).then((res) => res.data);

// body { enabled, monthlyTokenLimit } (null = the maximum); returns the settings. 400 VALIDATION_ERROR above the
// maximum, 409 WORKSPACE_ARCHIVED in an archived workspace
export const updateAssistantSettings = (workspaceId, body) =>
  api.put(`/workspaces/${workspaceId}/assistant`, body).then((res) => res.data);

// this month only: { month, totalTokens, effectiveLimit, byProject: [...], byUser: [...] }, biggest first
export const getAssistantUsage = (workspaceId, signal) =>
  api.get(`/workspaces/${workspaceId}/assistant/usage`, { signal }).then((res) => res.data);
