import BurndownView from "./BurndownView";
import ProgressView from "./ProgressView";
import SprintView from "./SprintView";
import TimeView from "./TimeView";
import VelocityView from "./VelocityView";
import WorkloadHistoryView from "./WorkloadHistoryView";
import {
  BurndownIllustration,
  ProgressIllustration,
  SprintIllustration,
  TimeIllustration,
  VelocityIllustration,
  WorkloadHistoryIllustration,
} from "./ReportIllustrations";
import { canSeeWorkload } from "../../utils/workload";

// every report in the Reports tab, in card order. A new one is one entry here:
// `id` is its url segment, `Illustration` the schematic picture on its card (no data), `description` the card's text,
// and `View` the full report (it gets projectId, workspace, project and title; with `ownTitle` it shows the title
// itself, else the tab puts it above). `scrumOnly` reports don't exist in Kanban
// projects; `canView` hides reports whose endpoint refuses the caller's role (e.g. Viewers on Workload history).
export const REPORTS = [
  {
    id: "progress",
    title: "Progress",
    description:
        "See overall completion by points or tasks, breakdowns by type, priority and assignee, milestones, risks, and weekly throughput.",
    Illustration: ProgressIllustration,
    View: ProgressView,
    ownTitle: true,
  },
  {
    id: "sprint",
    title: "Sprint",
    description:
        "Review how a sprint went: committed, added, removed, completed and carried-over work, goal outcome, and task lists.",
    Illustration: SprintIllustration,
    View: SprintView,
    scrumOnly: true,
    // the sprint's own name is the page's title, under the sprint picker
    ownTitle: true,
  },
  {
    id: "burndown",
    title: "Sprint burndown",
    description:
        "Follow the work left in a sprint day by day against an ideal line, to see early whether the sprint is on track.",
    Illustration: BurndownIllustration,
    View: BurndownView,
    scrumOnly: true,
    ownTitle: true,
  },
  {
    id: "velocity",
    title: "Velocity",
    description:
        "Compare the points committed and completed in recent sprints, and use the average to plan what the team takes on next.",
    Illustration: VelocityIllustration,
    View: VelocityView,
    scrumOnly: true,
    ownTitle: true,
  },
  {
    id: "time",
    title: "Time",
    description:
        "See the hours logged on tasks, per person and per task or day, for any period, to know where the effort is going.",
    Illustration: TimeIllustration,
    View: TimeView,
  },
  {
    id: "workload-history",
    title: "Workload history",
    description:
        "Look back across past weeks to see each person's peak allocation, average load, and where overallocation happened.",
    Illustration: WorkloadHistoryIllustration,
    View: WorkloadHistoryView,
    canView: canSeeWorkload,
    ownTitle: true,
  },
];

// the reports a project of this template and the caller's permissions have
export const reportsFor = (template, project = null) =>
    REPORTS.filter(
        (report) =>
            (!report.scrumOnly || template === "SCRUM") &&
            (!report.canView || !project || report.canView(project)),
    );