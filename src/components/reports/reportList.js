import BurndownView from "./BurndownView";
<<<<<<< HEAD
import TimePreview from "./TimePreview";
import TimeView from "./TimeView";
import VelocityPreview from "./VelocityPreview";
=======
>>>>>>> origin/main
import VelocityView from "./VelocityView";
import { BurndownIllustration, VelocityIllustration } from "./ReportIllustrations";

// every report in the Reports tab, in card order. A new one is one entry here:
<<<<<<< HEAD
// `id` is its url segment, `Preview` goes on its card and `View` is the full report (both get projectId; the full
// report also gets workspace and project). `scrumOnly` reports (sprints) don't exist in Kanban projects; Time is in both
export const REPORTS = [
  { id: "burndown", title: "Burndown", Preview: BurndownPreview, View: BurndownView, scrumOnly: true },
  { id: "velocity", title: "Velocity", Preview: VelocityPreview, View: VelocityView, scrumOnly: true },
  { id: "time", title: "Time", Preview: TimePreview, View: TimeView },
=======
// `id` is its url segment, `Illustration` the schematic picture on its card (no data), `description` the card's text,
// and `View` the full report (it gets projectId)
export const REPORTS = [
  {
    id: "burndown",
    title: "Sprint burndown",
    description:
      "Follow the work left in a sprint day by day against an ideal line, to see early whether the sprint is on track.",
    Illustration: BurndownIllustration,
    View: BurndownView,
  },
  {
    id: "velocity",
    title: "Velocity",
    description:
      "Compare the points committed and completed in recent sprints, and use the average to plan what the team takes on next.",
    Illustration: VelocityIllustration,
    View: VelocityView,
  },
>>>>>>> origin/main
];

// the reports a project of this template has
export const reportsFor = (template) => REPORTS.filter((report) => !report.scrumOnly || template === "SCRUM");
