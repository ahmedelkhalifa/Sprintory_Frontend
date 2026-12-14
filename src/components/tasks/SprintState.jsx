import DotLabel from "../general/DotLabel";
import { SPRINT_STATUS } from "../../constants/tasks";

// A sprint's state as a small dot and its word: green while it runs, red when cancelled, gray otherwise (a planned one
// hollow: not started). `status` is the SprintResponse's. Used by the Backlog's headings and the Sprints tab.
const SprintState = ({ status }) => {
  const { value, label, tone } = SPRINT_STATUS[status] ?? SPRINT_STATUS.PLANNED;

  // blue is for actions, so a completed sprint is gray here
  return <DotLabel label={label} tone={value === "COMPLETED" ? "text.secondary" : tone} hollow={value === "PLANNED"} />;
};

export default SprintState;
