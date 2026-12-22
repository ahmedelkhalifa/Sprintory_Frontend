// The Assistant (PMP-194, backend ai-docs.md): pure helpers for the Overview's Assistant card, the Assistant page and
// the Why? panel. The backend scores, sorts, explains and filters by permission; these only word what it sent and
// never work out a score, an order or a reason themselves.
import { PERMISSIONS } from "../constants/projects.js";
import { canOpenProjectChat } from "./chat.js";
import { allocationsPath } from "./allocation.js";
import { can, isProjectActive, milestonePath, projectPath, projectTabPath } from "./project.js";
import { applyActionText, canApplyAction } from "./proposal.js";
import { taskPath } from "./task.js";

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
  isProjectActive(project) ? "" : "Rin only looks at active projects.";

// the Overview card's rows: the first three as the server sorted them
export const INSIGHTS_ON_CARD = 3;
export const topInsights = (data) => (data?.insights ?? []).slice(0, INSIGHTS_ON_CARD);

// "2 more on Rin's page", "" when the card shows them all
export const moreInsightsText = (data) => {
  const more = (data?.insights?.length ?? 0) - INSIGHTS_ON_CARD;
  return more > 0 ? `${more} more on Rin's page` : "";
};

// the Assistant page's two lists, in the server's order. Each story adds its rules, the sections stay
// the Risks section's two tabs (PMP-198), each with the findings of one type
export const RISK_TABS = [
  { id: "delays", title: "Delays", types: ["DELAY_RISK"], empty: "No delay risks right now." },
  { id: "bottlenecks", title: "Bottlenecks", types: ["BOTTLENECK"], empty: "No bottlenecks right now." },
];

export const ASSISTANT_SECTIONS = [
  { id: "priorities", title: "Priorities", types: ["PRIORITY"], empty: "No issues found." },
  { id: "risks", title: "Risks", types: ["DELAY_RISK", "BOTTLENECK"], empty: "No delay risks or bottlenecks right now.", tabs: RISK_TABS },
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

// How long a factor's bar is in the Why? window, 0 to 1: its contribution against the largest one of the same insight,
// either sign. Only a drawing of the numbers as sent: nothing is added up, and the number beside the bar is the
// backend's. 0 when it isn't a number or no factor contributes anything
export const factorShare = (contribution, factors) => {
  if (typeof contribution !== "number" || !Number.isFinite(contribution)) return 0;
  const largest = Math.max(
    0,
    ...(factors ?? []).map((factor) => (Number.isFinite(factor?.contribution) ? Math.abs(factor.contribution) : 0)),
  );
  return largest > 0 ? Math.min(1, Math.abs(contribution) / largest) : 0;
};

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

// ---- delay risks on tasks and sprints (PMP-198) ----

// a task's `riskLevel` (WARNING, CRITICAL or null) comes with the task, worked out by the backend like the insight
export const RISK_LEVELS = {
  WARNING: { text: "Delay risk", tone: "warning.main" },
  CRITICAL: { text: "Critical delay risk", tone: "error.main" },
};

// the marker's level, or null for anything else (no risk, a newer backend's word)
export const riskLevelOf = (task) => (RISK_LEVELS[task?.riskLevel] ? task.riskLevel : null);
export const riskText = (level) => RISK_LEVELS[level]?.text ?? "";

// the delay-risk insight of one subject, as the backend sorted them: the first one wins
const subjectInsight = (data, subjectType, subjectId) =>
  (data?.insights ?? []).find(
    (insight) => insight.type === "DELAY_RISK" && insight.subject?.type === subjectType && insight.subject?.id === subjectId,
  ) ?? null;

// what a marker's Why? opens: found in one DELAY_RISK list, never worked out here
export const taskRiskInsight = (data, taskId) => subjectInsight(data, "TASK", taskId);
// the active sprint's banner
export const sprintRiskInsight = (data, sprintId) => subjectInsight(data, "SPRINT", sprintId);

// ---- corrective actions ----

// A suggested action opens the page where the change is made by hand; the few that can become a proposal also have Apply beside it. The ids
// in `parameters` are the project's own, so a bad one (not a positive whole number) gives no link. null: no page
const positive = (value) => (Number.isInteger(value) && value > 0 ? value : null);

export const insightActionPath = (action, workspace, project) => {
  const { taskId, sprintId, milestoneId, userId } = action?.parameters ?? {};
  switch (action?.type) {
    case "REASSIGN_TASK":
    case "RESCHEDULE_TASK":
    case "RAISE_TASK_PRIORITY":
    case "SET_PRIORITY":
    case "SPLIT_TASK":
    case "REVIEW_ASSIGNMENT":
      return positive(taskId) ? taskPath(workspace, project, taskId) : null;
    // the backlog is ranked, and sprints are planned, in the Backlog (Scrum only, like the sprint actions)
    case "REPRIORITIZE_TASK":
    case "MOVE_OUT_OF_SPRINT":
      return projectTabPath(workspace, project, "backlog");
    case "REVIEW_SPRINT_SCOPE":
      return positive(sprintId) ? projectTabPath(workspace, project, "backlog") : null;
    case "RESCHEDULE_MILESTONE":
      return positive(milestoneId) ? milestonePath(workspace, project, milestoneId) : null;
    case "ADJUST_ALLOCATION":
      return positive(userId) ? allocationsPath(workspace, project, userId) : null;
    default:
      return null;
  }
};

// the actions of an insight that have a page: [{ label, to }]
export const insightActionLinks = (insight, workspace, project) =>
  (insight?.suggestedActions ?? [])
    .map((action) => ({ label: action.label, to: insightActionPath(action, workspace, project) }))
    .filter((link) => link.to && link.label);

// A stuck column or an overloaded person can come with an action per task. A list row shows the first few so it
// stays a row; the Why? window keeps them all
export const ROW_LINKS_MAX = 3;
export const rowActionLinks = (insight, workspace, project) =>
  insightActionLinks(insight, workspace, project).slice(0, ROW_LINKS_MAX);

// The actions of an insight that "Apply" turns into a proposal (PMP-200, ai-docs.md §15.6), with the button's own text:
// [{ action, text }]. The link to the task stays beside it, since the person may want to look first
export const rowApplyActions = (insight) => {
  const actions = (insight?.suggestedActions ?? []).filter(canApplyAction).slice(0, ROW_LINKS_MAX);
  const context = {
    sources: insight?.sources ?? insight?.explanation?.sources ?? [],
    subjectId: insight?.subject?.type === "TASK" ? insight.subject.id : null,
    several: actions.length > 1,
  };
  return actions.map((action) => ({ action, text: applyActionText(action, context) }));
};

// ---- who or what an insight is about ----

// The backend's titles of risks are general ("Task at risk of delay") and the name is in `subject.label` ("MOB-42 Login
// page", a person, a milestone), so a list of risks needs it to tell its rows apart. Priorities already name the task in
// their title, so they never show it again, and neither does any title that already holds it. null: nothing to add
export const insightSubjectLabel = (insight) => {
  const label = typeof insight?.subject?.label === "string" ? insight.subject.label.trim() : "";
  if (!label || insight.type === "PRIORITY") return null;
  return String(insight.title ?? "").toLowerCase().includes(label.toLowerCase()) ? null : label;
};

// the insight as a screen reader's name for its buttons: the title, then who it is about when that adds something
export const insightSpokenName = (insight) => {
  const label = insightSubjectLabel(insight);
  return label ? `${insight.title}: ${label}` : insight.title;
};
