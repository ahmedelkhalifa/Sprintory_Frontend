import ToneChip from "../general/ToneChip";
import { PROJECT_STATUS, PROJECT_STATUS_LABEL } from "../../constants/projects";

// the project's state as a tag: Active (green), Completed (blue: it was delivered), Archived (neutral: a resting state,
// not a failure). A project without a status counts as active
const TONES = {
  [PROJECT_STATUS.ACTIVE]: "success.main",
  [PROJECT_STATUS.COMPLETED]: "primary.main",
  [PROJECT_STATUS.ARCHIVED]: "text.secondary",
};

const StatusChip = ({ status = PROJECT_STATUS.ACTIVE }) => (
  <ToneChip tag label={PROJECT_STATUS_LABEL[status] ?? status} tone={TONES[status] ?? "text.secondary"} />
);

export default StatusChip;
