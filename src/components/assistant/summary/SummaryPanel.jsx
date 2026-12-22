import { useState } from "react";
import { Alert, Box, Button, Skeleton, Snackbar, Tooltip, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import MarkdownText from "../MarkdownText";
import SourceList from "../SourceList";
import ToneChip from "../../general/ToneChip";
import { fromNow } from "../../../utils/format";
import {
  BASIC_SUMMARY_TEXT,
  isBasicSummary,
  keyNumberValue,
  summaryAuthor,
  summaryKind,
  summaryPeriod,
  summaryPlainText,
} from "../../../utils/summary";
import { LOADING_DELAY_SX } from "../../../theme/motion";

const KeyNumbers = ({ numbers }) => (
  <Box
    component="dl"
    sx={{ m: 0, mt: 2, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 1 }}
  >
    {numbers.map((number) => (
      <Box key={number.key ?? number.label} sx={{ p: 1.25, border: 1, borderColor: "divider", borderRadius: 2 }}>
        <Typography component="dt" variant="caption" sx={{ color: "text.secondary", display: "block" }}>
          {number.label}
        </Typography>
        <Typography component="dd" variant="h6" sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}>
          {keyNumberValue(number)}
        </Typography>
      </Box>
    ))}
  </Box>
);

// One summary (PMP-199 §14.10): who generated it and when, the period, "Basic summary" when it came from the
// template, the text, its key numbers and sources, Copy (plain text, no backend call) and Generate / Regenerate.
// `state` comes from useSummary. Generating is the only thing here that asks the backend for work
const SummaryPanel = ({ state, kind, projectName, px = { xs: 2, sm: 2.5 }, waiting }) => {
  const [copied, setCopied] = useState("");
  const { summary, loading, error, reload, generating, generateError, generate, ready } = state;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryPlainText(summary, { projectName }));
      setCopied("Summary copied.");
    } catch {
      setCopied("Couldn't copy. Select the text and copy it instead.");
    }
  };

  const generateButton = (
    <Button
      variant={summary ? "outlined" : "contained"}
      size="small"
      startIcon={<AutoAwesomeOutlinedIcon />}
      loading={generating}
      loadingPosition="start"
      disabled={!ready || loading}
      onClick={generate}
    >
      {summary ? "Regenerate" : "Generate"}
    </Button>
  );

  return (
    <Box sx={{ px, py: 2 }} aria-busy={loading || generating}>
      {!ready && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {waiting ?? "Pick a sprint to see its summary."}
        </Typography>
      )}
      {ready && loading && (
        <Box sx={LOADING_DELAY_SX}>
          <Skeleton width="40%" />
          <Skeleton />
          <Skeleton />
          <Skeleton width="70%" />
        </Box>
      )}
      {ready && !loading && error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={reload}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {ready && !loading && !error && !summary && (
        <Box>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
            No {summaryKind(kind).title.toLowerCase()} yet. Generate one to share where things stand.
          </Typography>
          {generateButton}
        </Box>
      )}

      {ready && !loading && !error && summary && (
        <Box component="article" aria-label={summaryKind(summary.kind).title}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mb: 1.5 }}>
            <Box sx={{ minWidth: 0, mr: "auto" }}>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {summaryAuthor(summary)}
                {summary.generatedAt && ` · ${fromNow(summary.generatedAt)}`}
              </Typography>
              {summaryPeriod(summary) && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {summaryPeriod(summary)}
                </Typography>
              )}
            </Box>
            {isBasicSummary(summary) && (
              <Tooltip title={BASIC_SUMMARY_TEXT}>
                <span>
                  <ToneChip tag label="Basic summary" />
                </span>
              </Tooltip>
            )}
            <Button variant="outlined" size="small" startIcon={<ContentCopyIcon />} onClick={copy}>
              Copy
            </Button>
            {generateButton}
          </Box>
          <MarkdownText text={summary.text} sources={summary.sources} />
          {summary.keyNumbers?.length > 0 && <KeyNumbers numbers={summary.keyNumbers} />}
          {summary.sources?.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" component="h4" sx={{ fontWeight: 600, color: "text.secondary" }}>
                Sources
              </Typography>
              <SourceList sources={summary.sources} />
            </Box>
          )}
        </Box>
      )}

      {generating && (
        <Typography variant="caption" component="p" sx={{ mt: 1, color: "text.secondary" }}>
          Writing the summary… this can take up to a minute.
        </Typography>
      )}
      {generateError && (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {generateError}
        </Alert>
      )}

      <Snackbar
        open={Boolean(copied)}
        autoHideDuration={3000}
        onClose={() => setCopied("")}
        message={copied}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Box>
  );
};

export default SummaryPanel;
