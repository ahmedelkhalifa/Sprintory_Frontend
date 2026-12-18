// Project health (R24, PMP-184, backend project-health-docs.md): pure helpers for the Overview's Project health card
// and the labels on the project lists. The backend picks the label and counts every signal; these only word them
// and build the links, never count anything themselves.
import { milestonePath, projectTabPath } from "./project.js";
import { MILESTONES_SECTION_ID } from "./milestone.js";
import { progressRiskLinks } from "./progressReport.js";
import { rangeDays, workloadPath } from "./workload.js";

// the label's text and color (the label always shows its text too, so it is never color alone, §7.1)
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

// whole days from a milestone's target date to the server's today (2026-12-01 → 2026-12-03 is 2); 0 without both
export const daysLate = (targetDate, today) =>
  targetDate && today ? rangeDays({ from: targetDate, to: today }) - 1 : 0;

// the card's one line under its title: the most serious reason, a little more precisely than the hover
// ("Alpha release is 2 days late", "3 tasks are overdue"), or the project's state. "" while there is nothing to say
export const healthHeadline = (health) => {
  if (!health) return "";
  if (health.label === "COMPLETED") return "This project is completed";
  if (health.label === "ARCHIVED") return "This project is archived";
  if (health.label === "HEALTHY") return "No risks found";
  const signals = health.signals;
  if (!signals) return "";
  // the first reason that has something to say (a hidden overallocation never does)
  const first = (health.reasons ?? []).find((reason) => REASON_TEXT[reason]?.(signals, health));
  if (first === "OVERDUE_MILESTONES") {
    const milestones = signals.overdueMilestones;
    if (milestones.length > 1) return `${milestones.length} milestones are late`;
    const days = daysLate(milestones[0].targetDate, health.today);
    return days > 0 ? `${milestones[0].name} is ${counted(days, "day", "days")} late` : `${milestones[0].name} is late`;
  }
  if (first === "OVERDUE_TASKS") {
    return signals.overdueTasks === 1 ? "1 task is overdue" : `${signals.overdueTasks} tasks are overdue`;
  }
  return first ? REASON_TEXT[first](signals, health) : "";
};

// the card's rows (§7.1 step 4), most serious first like the reasons:
// { id, title, pill, tone, label, to, scrollTo }. `pill` is the short count ("1 late", "3 tasks") in `tone`;
// null means none: the card shows "None" with a check and no link. `label` is the whole sentence, for screen readers.
// Only a sprint that is behind gets a row (the card doesn't repeat the sprint card), linking to its burndown. The
// overallocation row is left out when the caller can't see it (null), never shown as none. One overdue milestone
// links to its page; several scroll to the Overview's Milestones section (`scrollTo`, an element id). Completed /
// archived projects have no rows
export const healthSignalRows = (health, workspace, project) => {
  const signals = health?.signals;
  if (!signals) return [];
  // the task list with overdueOnly (Scrum: backlog, Kanban: board) and the Timeline, as the Progress report links them
  const links = progressRiskLinks(workspace, project);
  const milestones = signals.overdueMilestones ?? [];
  const sprint = signals.activeSprint;

  const rows = [
    {
      id: "overdueMilestones",
      title: "Overdue milestones",
      pill: milestones.length > 0 ? `${milestones.length} late` : null,
      tone: "error.main",
      label: REASON_TEXT.OVERDUE_MILESTONES(signals),
      to: milestones.length === 1 ? milestonePath(workspace, project, milestones[0].id) : null,
      scrollTo: milestones.length > 1 ? MILESTONES_SECTION_ID : null,
    },
  ];
  if (sprint?.burndownStatus === "BEHIND") {
    rows.push({
      id: "sprintBehind",
      title: sprint.name,
      pill: "Behind",
      tone: "error.main",
      label: sprintBehindText(health),
      // the backend counts it in points and working days whatever the Burndown page last used, so the link asks
      // for those, or the page could say "On track" right after "Behind"
      to: `${projectTabPath(workspace, project, "reports")}/burndown?sprint=${sprint.id}&unit=points&days=working`,
    });
  }
  rows.push(
    {
      id: "overdueTasks",
      title: "Overdue tasks",
      pill: signals.overdueTasks > 0 ? counted(signals.overdueTasks, "task", "tasks") : null,
      tone: "warning.main",
      label: REASON_TEXT.OVERDUE_TASKS(signals),
      to: links.overdue,
    },
    {
      id: "scheduleConflicts",
      title: "Schedule conflicts",
      pill: signals.scheduleConflicts > 0 ? counted(signals.scheduleConflicts, "conflict", "conflicts") : null,
      tone: "warning.main",
      label: REASON_TEXT.SCHEDULE_CONFLICTS(signals),
      to: links.conflicts,
    },
  );
  if (signals.overallocatedPeople != null) {
    rows.push({
      id: "overallocatedPeople",
      title: "Overallocated people",
      pill: signals.overallocatedPeople > 0 ? counted(signals.overallocatedPeople, "person", "people") : null,
      tone: "warning.main",
      label: REASON_TEXT.OVERALLOCATED_PEOPLE(signals),
      to: workloadPath(workspace, project),
    });
  }

  // a row with nothing to report links nowhere
  return rows.map((row) => (row.pill ? { scrollTo: null, ...row } : { ...row, to: null, scrollTo: null }));
};

// ---- the labels on the project lists (§4) ----

export const HEALTH_BATCH_MAX = 100;

// the ids to ask for: positive whole numbers, each once, at most 100 (the backend refuses more)
export const healthBatchIds = (ids = []) =>
  [...new Set(ids.map(Number).filter((id) => Number.isInteger(id) && id > 0))].slice(0, HEALTH_BATCH_MAX);

// the batch answer by project id; a project left out of it (not a member) simply has no entry, so no label
export const healthById = (list) => Object.fromEntries((list ?? []).map((health) => [health.projectId, health]));
