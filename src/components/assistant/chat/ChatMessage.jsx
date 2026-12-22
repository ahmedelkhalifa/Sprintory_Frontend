import { useId, useState } from "react";
import { Box, ButtonBase, Collapse, Typography } from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import MarkdownText from "../MarkdownText";
import ProposalCard from "../ProposalCard";
import RinMark from "../rin/RinMark";
import SourceChips from "./SourceChips";
import { fromNow } from "../../../utils/format";
import { RIN_NAME, stepFailed, stepsTitle, stopReasonText } from "../../../utils/assistantChat";

// the tools an answer used, folded by default: they explain the answer, they aren't it
const Steps = ({ steps }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Box>
      <ButtonBase
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={id}
        sx={{ gap: 0.5, borderRadius: 1, px: 0.5, ml: -0.5, color: "text.secondary", typography: "caption", fontWeight: 600 }}
      >
        <KeyboardArrowDownIcon
          aria-hidden
          sx={{ fontSize: 16, transition: "transform 150ms", transform: open ? "none" : "rotate(-90deg)" }}
        />
        {stepsTitle(steps)}
      </ButtonBase>
      <Collapse in={open} id={id}>
        <Box component="ol" sx={{ m: 0, mt: 0.5, pl: 0 }}>
          {steps.map((step, index) => {
            const failed = stepFailed(step);
            const Icon = failed ? ErrorOutlineIcon : CheckCircleOutlineIcon;
            return (
              <Box
                component="li"
                key={index}
                sx={{ listStyle: "none", display: "flex", alignItems: "center", gap: 0.75, py: 0.25 }}
              >
                <Icon
                  titleAccess={failed ? "Failed" : "Done"}
                  sx={{ flexShrink: 0, fontSize: 16, color: failed ? "warning.main" : "success.main" }}
                />
                <Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>
                  {step.label || step.tool}
                </Typography>
              </Box>
            );
          })}
        </Box>
      </Collapse>
    </Box>
  );
};

// Rin's side of the conversation: the mark beside the words, never a bubble. Also the "thinking" row
export const RinRow = ({ thinking = false, at, children }) => (
  <Box component="li" sx={{ listStyle: "none", display: "grid", gridTemplateColumns: "24px minmax(0, 1fr)", columnGap: 1.5 }}>
    <RinMark size={24} thinking={thinking} sx={{ mt: "1px" }} />
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" component="p" sx={{ fontWeight: 600, lineHeight: "24px" }}>
        {RIN_NAME}
        {at && (
          <Box component="span" sx={{ ml: 1, fontWeight: 400, color: "text.secondary", typography: "caption" }}>
            {fromNow(at)}
          </Box>
        )}
      </Typography>
      {children}
    </Box>
  </Box>
);

// one saved message: the user's question as plain text in a quiet bubble on the right; Rin's answer as safe Markdown
// beside its mark, then why it stopped early (a partial answer is still an answer), the proposal cards (PMP-200: Apply,
// Cancel and Open in form work here), the sources as pills and the steps, folded. `onNavigate` runs when a link in it
// leaves the page (the floating panel closes)
const ChatMessage = ({ message, project, workspace, onApplied, onNavigate }) => {
  if (message.role === "USER") {
    return (
      <Box component="li" sx={{ listStyle: "none", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
        <Typography
          variant="body2"
          sx={{
            maxWidth: "85%",
            px: 1.75,
            py: 1.25,
            borderRadius: "12px 12px 4px 12px",
            bgcolor: "action.hover",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {message.text}
        </Typography>
        {message.createdAt && (
          <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "text.secondary" }}>
            {fromNow(message.createdAt)}
          </Typography>
        )}
      </Box>
    );
  }

  const sources = message.sources ?? [];
  const steps = message.steps ?? [];
  const proposals = message.proposals ?? [];
  const stopped = stopReasonText(message.stopReason);
  return (
    <RinRow at={message.createdAt}>
      <Box sx={{ mt: 0.25 }} onClick={(event) => event.target.closest?.("a[href]") && onNavigate?.()}>
        <MarkdownText text={message.text} sources={sources} />
      </Box>
      {stopped && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "warning.main" }}>
          {stopped} The answer may be incomplete.
        </Typography>
      )}
      {proposals.map((proposal) => (
        <Box key={proposal.id} sx={{ mt: 1.5 }}>
          <ProposalCard proposal={proposal} projectId={project.id} workspace={workspace} project={project} onSettled={onApplied} />
        </Box>
      ))}
      {(sources.length > 0 || steps.length > 0) && (
        <Box sx={{ mt: 1.25, display: "flex", flexDirection: "column", gap: 1 }}>
          {sources.length > 0 && <SourceChips sources={sources} onOpen={onNavigate} />}
          {steps.length > 0 && <Steps steps={steps} />}
        </Box>
      )}
    </RinRow>
  );
};

export default ChatMessage;
