import BurndownView from "./BurndownView";
import TimeView from "./TimeView";
import VelocityView from "./VelocityView";
import { BurndownIllustration, TimeIllustration, VelocityIllustration } from "./ReportIllustrations";

// every report in the Reports tab, in card order. A new one is one entry here:
// `id` is its url segment, `Illustration` the schematic picture on its card (no data), `description` the card's text,
// and `View` the full report (it gets projectId, workspace and project). `scrumOnly` reports (sprints) don't exist in
// Kanban projects; Time is in both
export const REPORTS = [
  {
    id: "burndown",
    title: "Sprint burndown",
    description:
      "Follow the work left in a sprint day by day against an ideal line, to see early whether the sprint is on track.",
    Illustration: BurndownIllustration,
    View: BurndownView,
    scrumOnly: true,
  },
  {
    id: "velocity",
    title: "Velocity",
    description:
      "Compare the points committed and completed in recent sprints, and use the average to plan what the team takes on next.",
    Illustration: VelocityIllustration,
    View: VelocityView,
    scrumOnly: true,
  },
  {
    id: "time",
    title: "Time",
    description:
      "See the hours logged on tasks, per person and per task or day, for any period, to know where the effort is going.",
    Illustration: TimeIllustration,
    View: TimeView,
  },
];

// the reports a project of this template has
export const reportsFor = (template) => REPORTS.filter((report) => !report.scrumOnly || template === "SCRUM");
