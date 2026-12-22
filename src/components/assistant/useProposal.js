import { useCallback, useRef, useState } from "react";
import { applyProposal, cancelProposal, getProposal } from "../../api/proposalsApi";
import { errorCode, errorMessage } from "../../utils/apiError";
import {
  PROPOSAL_STATUS,
  allConfirmations,
  allPositions,
  applyBody,
  canApply,
  confirmationFromError,
  effectiveStatus,
} from "../../utils/proposal";

const SERVER_FAULT = "Something went wrong on the server. Nothing was changed, you can try again.";

// What one ProposalCard keeps (PMP-200, ai-docs.md §15.9): the proposal as the backend last sent it, the ticked items and
// confirmations, what was chosen or typed in its required fields, the typed text, and one request at a time. The backend decides everything: `200` always carries the
// proposal, FAILED included, so the card has one path for results. `onSettled(proposal)` runs when it reaches a final
// status (the page reloads what the change touched).
export const useProposal = ({ initial, projectId, onSettled }) => {
  const [proposal, setProposal] = useState(initial);
  const [ticked, setTicked] = useState(() => allPositions(initial));
  const [confirmed, setConfirmed] = useState([]);
  // confirmations a 409 asked for that the card didn't show
  const [extra, setExtra] = useState([]);
  const [highlighted, setHighlighted] = useState(null);
  const [typedText, setTypedText] = useState("");
  // the card's required fields by name (PMP-201 §16.2); a refused Apply keeps them
  const [inputs, setInputs] = useState({});
  const [busy, setBusy] = useState(null); // "apply" | "cancel" | "reload"
  const [error, setError] = useState("");
  // the last request got no answer, so the change may have been made: the card offers to check
  const [uncertain, setUncertain] = useState(false);
  // a second click before React has rendered the busy state
  const inFlight = useRef(false);

  const settle = useCallback(
    (next) => {
      setProposal(next);
      setError("");
      setUncertain(false);
      if (next.status !== PROPOSAL_STATUS.PENDING) onSettled?.(next);
    },
    [onSettled],
  );

  const run = async (kind, action) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setError("");
    try {
      await action();
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  // After a request got no answer, ask what the proposal is now. A final status is shown as it is; one still PENDING
  // means the request never arrived, and `whenPending` says so
  const recheck = async (whenPending) => {
    try {
      const next = await getProposal(projectId, proposal.id);
      settle(next);
      if (next.status === PROPOSAL_STATUS.PENDING) {
        setError(`The connection was lost before the server answered. The proposal is still waiting. ${whenPending}`);
      }
    } catch {
      setUncertain(true);
      setError("Can't reach the server, so the proposal may already have been applied or cancelled.");
    }
  };

  // the same check, on the card's own button
  const reload = () =>
    run("reload", () => recheck("Nothing was changed, so you can try again."));

  const apply = () =>
    run("apply", async () => {
      const state = { proposal, ticked, confirmed, extra, typedText, inputs };
      try {
        settle(await applyProposal(projectId, proposal.id, applyBody(state)));
      } catch (err) {
        const confirmation = confirmationFromError(err);
        if (confirmation) {
          // a confirmation the card didn't know: add its checkbox and let the user apply again
          setExtra((prev) => (prev.some((c) => c.type === confirmation.type) ? prev : [...prev, confirmation]));
          setConfirmed((prev) => prev.filter((type) => type !== confirmation.type));
          setHighlighted(confirmation.type);
          setError("One more confirmation is needed. Tick it below, then apply again.");
          return;
        }
        if (errorCode(err) === "NETWORK_ERROR") {
          // no answer: the change may have gone through
          await recheck("Nothing was changed, so you can apply it again.");
          return;
        }
        const status = err?.response?.status;
        setError(status >= 500 ? SERVER_FAULT : errorMessage(err, "Couldn't apply the proposal."));
      }
    });

  const cancel = () =>
    run("cancel", async () => {
      try {
        settle(await cancelProposal(projectId, proposal.id));
      } catch (err) {
        if (errorCode(err) === "NETWORK_ERROR") {
          await recheck("It wasn't cancelled, so you can try again.");
          return;
        }
        setError(errorMessage(err, "Couldn't cancel the proposal. Please try again."));
      }
    });

  const toggle = (list, setList) => (value) =>
    setList((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));

  const state = { proposal, ticked, confirmed, extra, typedText, inputs };
  const status = effectiveStatus(proposal);
  return {
    proposal,
    status,
    ticked,
    confirmed,
    typedText,
    inputs,
    confirmations: allConfirmations(proposal, extra),
    highlighted,
    busy,
    error,
    uncertain,
    canApply: canApply(state) && !busy,
    toggleItem: toggle(ticked, setTicked),
    toggleConfirmation: (type) => {
      setHighlighted(null);
      toggle(confirmed, setConfirmed)(type);
    },
    setTypedText: (text) => {
      setTypedText(text);
      setError("");
    },
    setInput: (name, value) => {
      setInputs((prev) => ({ ...prev, [name]: value }));
      setError("");
    },
    apply,
    cancel,
    reload,
  };
};
