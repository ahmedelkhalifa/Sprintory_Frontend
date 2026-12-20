import { useCallback, useRef, useState } from "react";
import { createProposalFromInsight } from "../../api/proposalsApi";
import { errorMessage } from "../../utils/apiError";

// the backend's own sentence says why an action can't become a proposal ("MOB-42 has several assignees. Open the task to
// choose whom to replace."), so a 400 and a 409 show it as it is
const MESSAGES = { VALIDATION_ERROR: null, BAD_REQUEST: null, CONFLICT: null };

const actionKey = (action) => `${action.type}:${JSON.stringify(action.parameters)}`;

/**
 * "Apply" on a suggested action (PMP-200, ai-docs.md §14.6): creates the proposal first, which changes nothing, then the
 * card previews it. `proposal` is the one to show (null: none), `startingKey` the action being prepared (its button
 * waits), `error` why one could not be made.
 */
export const useInsightProposal = (projectId) => {
  const [proposal, setProposal] = useState(null);
  const [startingKey, setStartingKey] = useState(null);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  const start = useCallback(
    async (action) => {
      // one at a time: a second click before React renders the waiting button
      if (inFlight.current) return;
      inFlight.current = true;
      setStartingKey(actionKey(action));
      setError("");
      try {
        setProposal(await createProposalFromInsight(projectId, action));
      } catch (err) {
        setError(errorMessage(err, "Couldn't prepare the change. Please try again.", MESSAGES));
      } finally {
        inFlight.current = false;
        setStartingKey(null);
      }
    },
    [projectId],
  );

  return {
    proposal,
    start,
    isStarting: (action) => startingKey === actionKey(action),
    close: useCallback(() => setProposal(null), []),
    error,
    clearError: useCallback(() => setError(""), []),
  };
};
