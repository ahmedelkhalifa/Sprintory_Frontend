import BurndownPreview from "./BurndownPreview";
import BurndownView from "./BurndownView";
import VelocityPreview from "./VelocityPreview";
import VelocityView from "./VelocityView";

// every report in the Reports tab, in card order. A new one is one entry here:
// `id` is its url segment, `Preview` goes on its card and `View` is the full report (both get projectId)
export const REPORTS = [
  { id: "burndown", title: "Burndown", Preview: BurndownPreview, View: BurndownView },
  { id: "velocity", title: "Velocity", Preview: VelocityPreview, View: VelocityView },
];
