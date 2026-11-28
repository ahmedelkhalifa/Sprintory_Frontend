import { TASK_ERROR_MESSAGES } from "./tasks";

// the texts for the time-logging refusals (backend time-logging-docs §3). null = the backend's own message, which says
// it best: the daily 24h limit (409), a business rule (400 INVALID_TIME_ENTRY, no fieldErrors), a completed or
// archived project (409 CONFLICT)
export const TIME_ERROR_MESSAGES = {
  ...TASK_ERROR_MESSAGES,
  RESOURCE_NOT_FOUND: "This task or time entry no longer exists, or you no longer have access to it.",
  ACCESS_DENIED: "You can't log time here, or change someone else's time.",
  TIME_DAILY_LIMIT_EXCEEDED: null,
  INVALID_TIME_ENTRY: null,
  CONFLICT: null,
};
