import { useCallback, useState } from "react";
import { useAsync } from "../../../hooks/useAsync";
import { generateSummary, getLatestSummary } from "../../../api/summariesApi";
import { errorCode } from "../../../utils/apiError";
import { assistantErrorText } from "../../../utils/assistantChat";
import { SUMMARY_ERROR_MESSAGES, cooldownMessage } from "../../../utils/summary";

// The latest summary of one kind (and sprint) and Generate. Reading never calls the model and has no cooldown; an
// empty answer is "not generated yet", not an error. A generated one replaces what's shown at once from its response
export const useSummary = ({ projectId, kind, sprintId = null, enabled = true }) => {
  // the sprint kind waits for its sprint, so "the active sprint" is never guessed by the backend behind our back
  const ready = enabled && (kind !== "SPRINT" || Boolean(sprintId));
  const key = `${projectId}:${kind}:${sprintId ?? ""}`;
  const latest = useAsync(
    (signal) => getLatestSummary(projectId, kind, { sprintId: kind === "SPRINT" ? sprintId : undefined }, signal),
    [projectId, kind, sprintId],
    { enabled: ready, fallback: "Couldn't load the summary." },
  );
  const [fresh, setFresh] = useState({ key: null, summary: null });
  const [run, setRun] = useState({ key: null, generating: false, error: "" });

  const generate = useCallback(async () => {
    setRun({ key, generating: true, error: "" });
    try {
      const summary = await generateSummary(projectId, kind, { sprintId: kind === "SPRINT" ? sprintId : undefined });
      setFresh({ key, summary });
      setRun({ key, generating: false, error: "" });
      return true;
    } catch (err) {
      const error =
        errorCode(err) === "AI_SUMMARY_COOLDOWN"
          ? cooldownMessage(err)
          : assistantErrorText(err, "Couldn't generate the summary. Try again.", SUMMARY_ERROR_MESSAGES);
      setRun({ key, generating: false, error });
      return false;
    }
  }, [projectId, kind, sprintId, key]);

  const mine = run.key === key;
  return {
    summary: fresh.key === key ? fresh.summary : (latest.data?.summary ?? null),
    loading: ready && latest.loading && fresh.key !== key,
    error: latest.error,
    reload: latest.reload,
    generating: mine && run.generating,
    generateError: mine ? run.error : "",
    generate,
    ready,
  };
};
