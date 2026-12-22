// The floating "Ask Rin" panel (PMP-199's chat, opened from anywhere in a workspace): pure helpers for which projects it
// can talk about, which one it shows and where the button stays out of the way.
import { canSeeAssistant, sectionInsights } from "./insight.js";

// the last project the panel was used for, so the next visit outside a project starts there
export const RIN_PROJECT_KEY = "rinProject";

// whether Rin's page shows its side panel (Needs attention and Summaries) beside the chat: "closed" once hidden
export const RIN_ASIDE_KEY = "rinAside";

// how many things Needs attention lists, for its button while the side panel is hidden: the priority suggestions and
// every risk tab's rows. undefined until both have loaded
export const needsAttentionCount = (priorityTotal, active, riskTabs) => {
  if (priorityTotal == null || !active) return undefined;
  return priorityTotal + (riskTabs ?? []).reduce((sum, tab) => sum + sectionInsights(active, tab).length, 0);
};

// the projects whose assistant the caller can open, from every page of the project list, by name
export const rinProjectsFromPages = (pages) => {
  const byId = new Map();
  for (const page of pages ?? []) {
    for (const project of page?.content ?? []) {
      if (project?.id != null && canSeeAssistant(project)) byId.set(String(project.id), project);
    }
  }
  return [...byId.values()].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }));
};

// The project the panel talks about: one picked in the panel while the url still names the project it was picked on,
// else the project in the url, else the last one used, else the first. null when Rin can see none of them
export const rinPanelProject = ({ projects, urlProjectId = null, picked = null, lastUsedId = null }) => {
  const list = projects ?? [];
  const find = (id) => (id == null ? null : (list.find((project) => String(project.id) === String(id)) ?? null));
  if (picked && picked.url === urlProjectId) {
    const chosen = find(picked.id);
    if (chosen) return chosen;
  }
  return find(urlProjectId) ?? find(lastUsedId) ?? list[0] ?? null;
};

// pages where the button would sit on something of the same kind: Rin's own page (its chat is right there) and the
// project chats, whose send button is in the same corner
const HIDDEN_ON = [/\/projects\/[^/]+\/assistant\/?$/, /\/projects\/[^/]+\/chat\/?$/, /^\/workspaces\/[^/]+\/chats(\/|$)/];
export const hidesAskRin = (pathname) => HIDDEN_ON.some((pattern) => pattern.test(pathname ?? ""));

// the project id in a workspace project url (/workspaces/acme/projects/12/board → "12"), else null
export const urlProjectIdOf = (pathname) => /^\/workspaces\/[^/]+\/projects\/(\d+)(\/|$)/.exec(pathname ?? "")?.[1] ?? null;
