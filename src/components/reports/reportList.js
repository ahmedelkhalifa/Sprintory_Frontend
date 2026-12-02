import BurndownView from "./BurndownView";
import VelocityView from "./VelocityView";
import { BurndownIllustration, VelocityIllustration } from "./ReportIllustrations";

// every report in the Reports tab, in card order. A new one is one entry here:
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
];
