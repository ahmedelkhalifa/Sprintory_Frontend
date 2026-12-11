import api from "./client";

// iCal calendar feeds (R28, PMP-59; backend integrations-docs.md §5). A feed's URL holds a secret token and is
// answered only once, by create / regenerate (the server keeps a hash): { url, createdAt }.

// 5.1 the caller's own feeds, never their URLs: { personal: { createdAt } | null, projects: [{ projectId, … }] }
export const listCalendarFeeds = (signal) => api.get("/calendar-feeds", { signal }).then((res) => res.data);

// 5.2 creates the personal feed, or regenerates it (the old URL answers 404 at once)
export const createPersonalFeed = () => api.post("/calendar-feeds/personal").then((res) => res.data);

export const deletePersonalFeed = () => api.delete("/calendar-feeds/personal");

// 5.3 the caller's feed of one project (CALENDAR_FEED: every role but Viewer), created or regenerated
export const createProjectFeed = (projectId) => api.post(`/projects/${projectId}/calendar-feed`).then((res) => res.data);

// 5.4 also allowed when the project became read-only
export const deleteProjectFeed = (projectId) => api.delete(`/projects/${projectId}/calendar-feed`);
