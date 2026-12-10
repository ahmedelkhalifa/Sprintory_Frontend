// Project health (R24, PMP-184, backend project-health-docs.md): pure helpers for the Overview's Project health card
// and the labels on the project lists. The backend picks the label and counts every signal; these only word them
// and build the links, never count anything themselves.
import { milestonePath, projectTabPath } from "./project.js";
import { MILESTONES_SECTION_ID } from "./milestone.js";
import { progressRiskLinks } from "./progressReport.js";
import { workloadPath } from "./workload.js";

// the label's text and color (the component adds the icon, so it is never color alone, §7.1)
export const HEALTH_LABELS = {
  AT_RISK: { text: "At risk", tone: "error.main" },
  NEEDS_ATTENTION: { text: "Needs attention", tone: "warning.main" },
  HEALTHY: { text: "Healthy", tone: "success.main" },
  COMPLETED: { text: "Completed", tone: "text.secondary" },
  ARCHIVED: { text: "Archived", tone: "text.secondary" },
};

// null for a label we don't know (a newer backend): better no label than a wrong one
export const healthLabel = (label) => HEALTH_LABELS[label] ?? null;

// "1 overdue task" / "3 overdue tasks"
const counted = (count, one, many) => `${count} ${count === 1 ? one : many}`;

// "Sprint 3 is behind schedule", or "" when there is no active sprint or it isn't behind
export const sprintBehindText = (health) => {
  const sprint = health?.signals?.activeSprint;
  return sprint?.burndownStatus === "BEHIND" ? `${sprint.name} is behind schedule` : "";
};

// one sentence per reason code, from the counts in `signals` (suggested texts in §3.4)
const REASON_TEXT = {
  OVERDUE_MILESTONES: (signals) =>
    counted((signals.overdueMilestones ?? []).length, "overdue milestone", "overdue milestones"),
  SPRINT_BEHIND: (signals, health) => sprintBehindText(health),
  OVERDUE_TASKS: (signals) => counted(signals.overdueTasks, "overdue task", "overdue tasks"),
  SCHEDULE_CONFLICTS: (signals) => counted(signals.scheduleConflicts, "schedule conflict", "schedule conflicts"),
  // null means hidden for this caller, so it never becomes a sentence
  OVERALLOCATED_PEOPLE: (signals) =>
    signals.overallocatedPeople == null
      ? ""
      : `${counted(signals.overallocatedPeople, "person", "people")} overallocated in the next 8 weeks`,
};

// the label's hover: every reason as a sentence, in the backend's order (most serious first). Healthy says so;
// a completed or archived project has none
export const healthReasonLines = (health) => {
  if (!health) return [];
  if (health.label === "HEALTHY") return ["No risks found."];
  const signals = health.signals;
  if (!signals) return [];
  return (health.reasons ?? []).map((reason) => REASON_TEXT[reason]?.(signals, health) ?? "").filter(Boolean);
};

// the card's rows (§7.1 step 4), in the contract's order: { id, title, text, to, scrollTo }.
// `text` null means none: the card shows "None" with a check and no link. The overallocation row is left out when
// the caller can't see it (null), never shown as none. One overdue milestone links to its page; several scroll to
// the Overview's Milestones section (`scrollTo`, an element id). Completed / archived projects have no rows
export const healthSignalRows = (health, workspace, project) => {
  const signals = health?.signals;
  if (!signals) return [];
  // the task list with overdueOnly (Scrum: backlog, Kanban: board) and the Timeline, as the Progress report links them
  const links = progressRiskLinks(workspace, project);
  const milestones = signals.overdueMilestones ?? [];

  const rows = [
    {
      id: "overdueTasks",
      title: "Overdue tasks",
      text: signals.overdueTasks > 0 ? counted(signals.overdueTasks, "overdue task", "overdue tasks") : null,
      to: links.overdue,
    },
    {
      id: "scheduleConflicts",
      title: "Schedule conflicts",
      text: signals.scheduleConflicts > 0 ? counted(signals.scheduleConflicts, "conflict", "conflicts") : null,
      to: links.conflicts,
    },
  ];
  if (signals.overallocatedPeople != null) {
    rows.push({
      id: "overallocatedPeople",
      title: "Overallocated people",
      text:
        signals.overallocatedPeople > 0
          ? `${counted(signals.overallocatedPeople, "person", "people")} in the next 8 weeks`
          : null,
      to: workloadPath(workspace, project),
    });
  }
  rows.push({
    id: "overdueMilestones",
    title: "Overdue milestones",
    text: milestones.length > 0 ? counted(milestones.length, "overdue milestone", "overdue milestones") : null,
    to: milestones.length === 1 ? milestonePath(workspace, project, milestones[0].id) : null,
    scrollTo: milestones.length > 1 ? MILESTONES_SECTION_ID : null,
  });

  // a row with nothing to report links nowhere
  return rows.map((row) => (row.text ? { scrollTo: null, ...row } : { ...row, to: null, scrollTo: null }));
};

// the line under the rows when the active sprint is behind (the card doesn't repeat the sprint card, so this only
// explains an "At risk" that the four rows can't): { text, to } with the sprint's burndown, or null
export const sprintBehindLine = (health, workspace, project) => {
  const text = sprintBehindText(health);
  if (!text) return null;
  const sprintId = health.signals.activeSprint.id;
  return { text, to: `${projectTabPath(workspace, project, "reports")}/burndown?sprint=${sprintId}` };
};

// ---- the labels on the project lists (§4) ----

export const HEALTH_BATCH_MAX = 100;

// the ids to ask for: positive whole numbers, each once, at most 100 (the backend refuses more)
export const healthBatchIds = (ids = []) =>
  [...new Set(ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, HEALTH_BATCH_MAX);

// the batch answer by project id; a project left out of it (not a member) simply has no entry, so no label
export const healthById = (list) => Object.fromEntries((list ?? []).map((health) => [health.projectId, health]));
