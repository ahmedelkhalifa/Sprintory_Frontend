import { useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import { FaSlack } from "react-icons/fa";
import PageLayout from "../../components/layouts/PageLayout";
import LoadState from "../../components/general/LoadState";
import { cancelSlackAuthorization, completeSlackAuthorization } from "../../api/slackApi";
import { errorMessage } from "../../utils/apiError";
import { SLACK_CALLBACK_MESSAGES, SLACK_TEXTS, clearSlackAttempt, readSlackAttempt } from "../../utils/slack";

// /integrations/slack/callback (slack-docs.md §7.2): Slack sends the browser here after the Project Manager chose a
// channel (?code=&state=) or said no (?error=&state=). The state must match the one saved before leaving. Then the
// code is sent once, or the attempt is cancelled, and the page goes back to the project's Integrations section, which
// says how it ended. Only a failed exchange stays here, with the reason. Outside the workspace pages: the project comes
// from the saved attempt, never from the url.
const SlackCallbackPage = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const started = useRef(false);
  // read once, before anything renders; the effect below uses both up
  const [answer] = useState(() => ({ code: params.get("code"), error: params.get("error") }));
  const [attempt] = useState(() => readSlackAttempt(window.sessionStorage, params.get("state")));
  const [error, setError] = useState(attempt ? "" : SLACK_TEXTS.stateMismatch);

  useEffect(() => {
    // the code and the state work once: StrictMode's second run must not send them again
    if (started.current) return;
    started.current = true;
    clearSlackAttempt(window.sessionStorage);
    // out of the address bar and the history too, so a reload or Back can't send them again
    setParams({}, { replace: true });
    if (!attempt) return;

    const goBack = (severity, text) => navigate(attempt.returnTo, { replace: true, state: { slackNotice: { severity, text } } });

    if (answer.error || !answer.code) {
      const cancelled = answer.error === "access_denied";
      // an attempt that already expired can't be cancelled, and doesn't need to be
      cancelSlackAuthorization(attempt.projectId, attempt.state)
        .catch(() => {})
        .then(() => goBack(cancelled ? "info" : "error", cancelled ? SLACK_TEXTS.cancelled : SLACK_TEXTS.refused));
      return;
    }
    completeSlackAuthorization(attempt.projectId, { code: answer.code, state: attempt.state })
      .then((channel) => goBack("success", `${channel.channelName} is connected. Updates are posted there from now on.`))
      .catch((err) => setError(errorMessage(err, "Couldn't reach Slack. Try again.", SLACK_CALLBACK_MESSAGES)));
  }, [answer, attempt, navigate, setParams]);

  return (
    <PageLayout>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 3 }}>
        <Box component={FaSlack} aria-hidden sx={{ fontSize: 24 }} />
        <Typography component="h1" variant="h4">
          Connect a Slack channel
        </Typography>
      </Stack>

      <Paper variant="outlined" sx={{ maxWidth: 720 }}>
        {error ? (
          <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 }, alignItems: "flex-start" }}>
            <Alert severity="error" sx={{ alignSelf: "stretch" }}>
              {error}
            </Alert>
            <Button component={RouterLink} to={attempt?.returnTo ?? "/"} variant="outlined">
              {attempt ? "Back to Integrations" : "Go to home"}
            </Button>
          </Stack>
        ) : (
          <LoadState loading rows={2} />
        )}
      </Paper>
    </PageLayout>
  );
};

export default SlackCallbackPage;
