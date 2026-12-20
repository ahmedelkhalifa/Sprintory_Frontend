import { useId, useState } from "react";
import { Box, ButtonBase, Collapse, Typography } from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import MarkdownText from "../MarkdownText";
import SourceList from "../SourceList";
import ProposalCard from "../ProposalCard";
import ProposalCard from "./ProposalCard";
import { fromNow } from "../../../utils/format";
import { stepFailed, stepsTitle, stopReasonText } from "../../../utils/assistantChat";

// the tools an answer used, folded by default: they explain the answer, they aren't it
const Steps = ({ steps }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Box sx={{ mt: 1 }}>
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

const Section = ({ title, children }) => (
  <Box sx={{ mt: 1.5 }}>
    <Typography variant="caption" component="h4" sx={{ fontWeight: 600, color: "text.secondary" }}>
      {title}
    </Typography>
    {children}
  </Box>
);

const Time = ({ at, align }) =>
  at ? (
    <Typography variant="caption" component="p" sx={{ mt: 0.25, color: "text.secondary", textAlign: align }}>
      {fromNow(at)}
    </Typography>
  ) : null;

// one saved message: the user's question as plain text on the right, the answer as safe Markdown with its sources,
// steps, proposals (the card of PMP-200: Apply, Cancel and Open in form work here) and why it stopped early (a partial
// answer is still an answer)
const ChatMessage = ({ message, project, workspace, onApplied }) => {
// steps, proposals and why it stopped early (a partial answer is still an answer)
const ChatMessage = ({ message }) => {
  if (message.role === "USER") {
    return (
      <Box component="li" sx={{ listStyle: "none", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
        <Typography
          variant="body2"
          sx={{
            maxWidth: "85%",
            px: 1.5,
            py: 1,
            borderRadius: 3,
            bgcolor: "action.hover",
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
          }}
        >
          {message.text}
        </Typography>
        <Time at={message.createdAt} align="right" />
      </Box>
    );
  }

  const sources = message.sources ?? [];
  const steps = message.steps ?? [];
  const proposals = message.proposals ?? [];
  const stopped = stopReasonText(message.stopReason);
  return (
    <Box component="li" sx={{ listStyle: "none" }}>
      <MarkdownText text={message.text} sources={sources} />
      {stopped && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "warning.main" }}>
          {stopped} The answer may be incomplete.
        </Typography>
      )}
      {proposals.map((proposal) => (
        <Box key={proposal.id} sx={{ mt: 1.5 }}>
          <ProposalCard proposal={proposal} projectId={project.id} workspace={workspace} project={project} onSettled={onApplied} />
        </Box>
        <ProposalCard key={proposal.id} proposal={proposal} />
      ))}
      {sources.length > 0 && (
        <Section title="Sources">
          <SourceList sources={sources} />
        </Section>
      )}
      {steps.length > 0 && <Steps steps={steps} />}
      <Time at={message.createdAt} />
    </Box>
  );
};

export default ChatMessage;
