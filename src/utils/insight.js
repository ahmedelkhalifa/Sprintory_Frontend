// The Assistant (PMP-194, backend ai-docs.md): pure helpers for the Overview's Assistant card, the Assistant page and
// the Why? panel. The backend scores, sorts, explains and filters by permission; these only word what it sent and
// never work out a score, an order or a reason themselves.
import { PERMISSIONS } from "../constants/projects.js";
import { canOpenProjectChat } from "./chat.js";
import { can, isProjectActive, projectPath } from "./project.js";

export const INSIGHT_TYPES = {
  PRIORITY: "Priority",
  DELAY_RISK: "Delay risk",
  BOTTLENECK: "Bottleneck",
};

// the words always go with the color, so it never relies on color alone
export const INSIGHT_SEVERITIES = {
  CRITICAL: { text: "Critical", tone: "error.main" },
  WARNING: { text: "Warning", tone: "warning.main" },
  INFO: { text: "Info", tone: "primary.main" },
};

// what a newer backend may add still shows, by its code in words ("SOME_KIND" -> "Some kind"), without a color
const codeLabel = (code) => {
  const words = String(code ?? "").toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const insightTypeLabel = (type) => INSIGHT_TYPES[type] ?? codeLabel(type);
export const insightSeverity = (severity) => INSIGHT_SEVERITIES[severity] ?? { text: codeLabel(severity), tone: "text.secondary" };

// the Assistant page (not a tab): …/projects/15/assistant
export const assistantPath = (workspace, project) => `${projectPath(workspace, project)}/assistant`;

// project members who can see its work, Viewers included. A workspace admin outside the project would get 404
export const canSeeAssistant = (project) => canOpenProjectChat(project) && can(project, PERMISSIONS.VIEW_WORK);

// a completed or archived project has no insights, which isn't the same as "no issues"
export const closedProjectText = (project) =>
  isProjectActive(project) ? "" : "The Assistant only looks at active projects.";

// the Overview card's rows: the first three as the server sorted them
export const INSIGHTS_ON_CARD = 3;
export const topInsights = (data) => (data?.insights ?? []).slice(0, INSIGHTS_ON_CARD);

// "2 more on the Assistant page", "" when the card shows them all
export const moreInsightsText = (data) => {
  const more = (data?.insights?.length ?? 0) - INSIGHTS_ON_CARD;
  return more > 0 ? `${more} more on the Assistant page` : "";
};

// the Assistant page's two lists, in the server's order. Each story adds its rules, the sections stay
export const ASSISTANT_SECTIONS = [
  { id: "priorities", title: "Priorities", types: ["PRIORITY"], empty: "No priority suggestions right now." },
  { id: "risks", title: "Risks", types: ["DELAY_RISK", "BOTTLENECK"], empty: "No delay risks or bottlenecks right now." },
];
export const sectionInsights = (data, section) =>
  (data?.insights ?? []).filter((insight) => section.types.includes(insight.type));

// ---- the Why? panel ----

// at most two decimals, and no "-0"
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2, signDisplay: "negative" });
const signedNumber = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

// a factor's value is a number, a text or a yes / no
export const factorValue = (value) => {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return typeof value === "number" ? number.format(value) : String(value ?? "—");
};

// "Score 80", as the backend worked it out
export const insightScore = (score) => `Score ${number.format(score)}`;

// the weight in the rule's own units, as sent (the contract doesn't promise a share of 1, so never a percentage)
export const factorWeight = (weight) => number.format(weight);

// points added to or taken from the score: "+60", "-10", "0"
export const factorContribution = (contribution) => signedNumber.format(contribution);

// Only a path inside the app may become a link. The backend checks it too; anything else shows as plain text
export const sourceLink = (source) => {
  const link = source?.link;
  return typeof link === "string" && /^\/workspaces\/[^\\]*$/.test(link) && !link.includes("//") ? link : null;
};

// "Task", "Milestone", before the source's own label
export const sourceTypeLabel = (type) => codeLabel(type);

// ---- dismissing ----

// our words for the refusals: 404 is an insight whose facts changed meanwhile, 409 a project that became read-only
// (the backend's own sentence)
export const DISMISS_MESSAGES = {
  RESOURCE_NOT_FOUND: "This insight has changed, so the list was updated.",
  CONFLICT: null,
};
