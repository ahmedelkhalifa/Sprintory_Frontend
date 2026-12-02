import BurndownPreview from "./BurndownPreview";
import BurndownView from "./BurndownView";
import TimePreview from "./TimePreview";
import TimeView from "./TimeView";
import VelocityPreview from "./VelocityPreview";
import VelocityView from "./VelocityView";

// every report in the Reports tab, in card order. A new one is one entry here:
// `id` is its url segment, `Preview` goes on its card and `View` is the full report (both get projectId; the full
// report also gets workspace and project). `scrumOnly` reports (sprints) don't exist in Kanban projects; Time is in both
export const REPORTS = [
  { id: "burndown", title: "Burndown", Preview: BurndownPreview, View: BurndownView, scrumOnly: true },
  { id: "velocity", title: "Velocity", Preview: VelocityPreview, View: VelocityView, scrumOnly: true },
  { id: "time", title: "Time", Preview: TimePreview, View: TimeView },
];

// the reports a project of this template has
export const reportsFor = (template) => REPORTS.filter((report) => !report.scrumOnly || template === "SCRUM");
