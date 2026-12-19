// friendlier text for codes whose backend message is too generic for the UI;
// every other code shows the backend message, which is safe to display
// the assistant's four refusals (ai-docs.md §11.6). One place for every screen that asks it something: the text is
// shown next to the input and the user's draft stays. Only AI_DISABLED adds a hint to the backend's own sentence
export const AI_ERROR_CODES = ["AI_UNAVAILABLE", "AI_DISABLED", "AI_RATE_LIMIT", "AI_BUDGET_EXCEEDED"];

const AI_MESSAGES = {
  AI_UNAVAILABLE: "The assistant is not available right now.",
  AI_DISABLED: "The assistant is turned off for this workspace. Ask a workspace admin to turn it on.",
  AI_RATE_LIMIT: "You have sent too many questions. Try again later.",
  AI_BUDGET_EXCEEDED: "This month's assistant budget is used up.",
};

const MESSAGES = {
  ...AI_MESSAGES,
  VALIDATION_ERROR: "Please check the entered values.",
  ACCESS_DENIED: "You don't have permission to do this.",
  RESOURCE_NOT_FOUND: "Not found, or you don't have access.",
  CONFLICT: "That name is already in use.",
  NETWORK_ERROR: "Can't reach the server.",
};

const GENERIC = "Something went wrong. Please try again.";

// no response at all means the request never reached the backend
export const errorCode = (err) => (err?.response ? err.response.data?.code : "NETWORK_ERROR");

export const isAiError = (err) => AI_ERROR_CODES.includes(errorCode(err));

// `overrides` are a page's own texts by code, e.g. { BAD_REQUEST: "This team no longer exists." }; an override of
// null means "the backend's own message for this code", e.g. { CONFLICT: null } where CONFLICT isn't a taken name
export const errorMessage = (err, fallback = GENERIC, overrides = {}) => {
  const code = errorCode(err);
  const backend = err?.response?.data?.message;
  if (code in overrides && overrides[code] === null) return backend ?? fallback;
  return overrides[code] ?? MESSAGES[code] ?? backend ?? fallback;
};

// a request cancelled by an effect cleanup, not a real failure
export const isAbort = (err) => err?.code === "ERR_CANCELED";
