import { useId } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import ApplyButton from "./ApplyButton";
import { SeverityChip } from "./InsightRow";
import SourceChips from "./chat/SourceChips";
import { useLatched } from "../../hooks/useLatched";
import { applyActionText, canApplyAction } from "../../utils/proposal";
import {
  factorContribution,
  factorShare,
  factorValue,
  factorWeight,
  insightActionPath,
  insightScore,
  insightSubjectLabel,
  insightTypeLabel,
} from "../../utils/insight";

const tabular = { fontVariantNumeric: "tabular-nums" };

const Part = ({ title, children }) => (
  <Box component="section" aria-label={title} sx={{ mt: 3 }}>
    <Typography variant="caption" component="h3" sx={{ display: "block", fontWeight: 600, color: "text.secondary", mb: 1 }}>
      {title}
    </Typography>
    {children}
  </Box>
);

// a factor's contribution drawn as a bar against the largest one (neutral ink, never the action blue); a negative one is
// lighter, a zero one a tick. Decorative: the signed number beside it says the same
const FactorBar = ({ contribution, factors }) => {
  const share = factorShare(contribution, factors);
  return (
    <Box aria-hidden sx={{ height: 6, display: "flex", alignItems: "center" }}>
      <Box
        sx={(theme) => ({
          height: share > 0 ? 6 : 10,
          width: share > 0 ? `${share * 100}%` : 2,
          minWidth: 2,
          borderRadius: share > 0 ? 999 : 0,
          bgcolor: alpha(theme.palette.text.primary, contribution < 0 || share === 0 ? 0.2 : 0.55),
        })}
      />
    </Box>
  );
};

// What the score is made of, one row per factor in the rule's own order: its name with the weight under it, the value
// as sent, a bar and the signed contribution. On a phone the name and the number share the first line, the value and
// the bar the second
const Factors = ({ factors }) => (
  <Box component="ul" sx={{ m: 0, p: 0 }}>
    {/* a rule may name two factors the same, and the list never changes while it's open */}
    {factors.map((factor, index) => (
      <Box
        component="li"
        key={index}
        sx={{
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr) minmax(0, 1fr) 52px", sm: "minmax(0, 1.5fr) minmax(56px, 0.8fr) minmax(0, 1.2fr) 52px" },
          gridTemplateAreas: { xs: '"name name contrib" "value bar bar"', sm: '"name value bar contrib"' },
          alignItems: "center",
          columnGap: 2,
          rowGap: 0.5,
          py: 1,
          ...(index < factors.length - 1 && { borderBottom: 1, borderColor: "divider" }),
        }}
      >
        <Box sx={{ gridArea: "name", minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
            {factor.label}
          </Typography>
          <Typography variant="caption" sx={{ display: "block", color: "text.secondary", ...tabular }}>
            Weight {factorWeight(factor.weight)}
          </Typography>
        </Box>
        <Typography variant="body2" sx={{ gridArea: "value", minWidth: 0, overflowWrap: "anywhere", ...tabular }}>
          {factorValue(factor.value)}
        </Typography>
        <Box sx={{ gridArea: "bar", minWidth: 0 }}>
          <FactorBar contribution={factor.contribution} factors={factors} />
        </Box>
        <Typography
          variant="body2"
          sx={{ gridArea: "contrib", textAlign: "right", fontWeight: 600, whiteSpace: "nowrap", ...tabular }}
        >
          {factorContribution(factor.contribution)}
        </Typography>
      </Box>
    ))}
  </Box>
);

// "Why?" (PMP-194): the one explanation window of every insight, for the Overview's card, Rin's page, the Backlog's
// suggested priorities, the risk markers and the sprint's risk banner. The kind and score, the title and what it is
// about, then what the score is made of as rows with bars, the suggested actions and the sources as pills; the rule's
// version sits by Close. It shows the numbers the rule used exactly as the backend sent them and never adds them up
// itself (a bar is only that number against the largest). The suggested actions are only advice here: nothing in this window changes the project.
// `insight` null closes it (Escape and the backdrop too); the focus goes back to the "Why?" that opened it.
// With the `workspace` and `project` the suggested actions that have a page become links to it (PMP-198: the change is
// made by hand there). With `onApply` the actions that can become a proposal (PMP-200) also have an Apply button.
const WhyPanel = ({ insight, onClose, workspace, project, onApply }) => {
  const titleId = useId();
  const shown = useLatched(insight);
  if (!shown) return null;
  const { factors = [], sources = [], ruleVersion } = shown.explanation ?? {};
  const actions = shown.suggestedActions ?? [];
  const subject = insightSubjectLabel(shown);
  const appliable = onApply ? actions.filter(canApplyAction).length : 0;

  return (
    <Dialog open={Boolean(insight)} onClose={onClose} maxWidth="sm" fullWidth aria-labelledby={titleId}>
      <DialogTitle component="div" sx={{ pb: 1.5 }}>
        {/* what kind of finding and how strong, the score at the right edge */}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5, mb: 1 }}>
          {/* a scored task (PMP-197) comes without one */}
          {shown.severity && <SeverityChip severity={shown.severity} />}
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {insightTypeLabel(shown.type)}
          </Typography>
          <Typography variant="body2" sx={{ ml: "auto", fontWeight: 600, ...tabular }}>
            {insightScore(shown.score)}
          </Typography>
        </Box>
        <Typography id={titleId} variant="h6" component="h2" sx={{ overflowWrap: "anywhere" }}>
          {shown.title}
          {/* who or what it is about, inside the title so the dialog's name says it too */}
          {subject && (
            <Typography component="span" variant="body2" sx={{ display: "block", color: "text.secondary", fontWeight: 400, mt: 0.25 }}>
              {subject}
            </Typography>
          )}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Part title="What it is based on">
          {factors.length > 0 ? (
            <Factors factors={factors} />
          ) : (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              No factors were given.
            </Typography>
          )}
        </Part>

        {actions.length > 0 && (
          <Part title="What you could do">
            <Box component="ul" sx={{ m: 0, p: 0 }}>
              {actions.map((action, index) => {
                // each action has its own page (a column's actions share a label but not a task)
                const to = workspace && project ? insightActionPath(action, workspace, project) : null;
                // Apply opens the proposal card (PMP-200); the link to the task stays beside it
                const applyable = onApply && canApplyAction(action);
                return (
                  <Box
                    key={index}
                    component="li"
                    sx={{
                      listStyle: "none",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      columnGap: 1.5,
                      rowGap: 0.75,
                      py: 1,
                      ...(index < actions.length - 1 && { borderBottom: 1, borderColor: "divider" }),
                    }}
                  >
                    <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere", flex: "1 1 200px" }}>
                      {to ? (
                        <Link component={RouterLink} to={to} underline="hover" onClick={onClose}>
                          {action.label}
                        </Link>
                      ) : (
                        action.label
                      )}
                    </Typography>
                    {applyable && (
                      <ApplyButton
                        apply={{
                          label: applyActionText(action, {
                            sources,
                            subjectId: shown.subject?.type === "TASK" ? shown.subject.id : null,
                            several: appliable > 1,
                          }),
                          onClick: () => {
                            onClose();
                            onApply(action);
                          },
                        }}
                        about={shown.title}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
            <Typography variant="caption" component="p" sx={{ mt: 0.5, color: "text.secondary" }}>
              Nothing changes until you apply a suggestion, after a preview, or make the change yourself.
            </Typography>
          </Part>
        )}

        {sources.length > 0 && (
          <Part title="Sources">
            <SourceChips sources={sources} onOpen={onClose} />
          </Part>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 2 }}>
        {ruleVersion && (
          <Typography variant="caption" sx={{ mr: "auto", color: "text.secondary", overflowWrap: "anywhere", minWidth: 0 }}>
            Rule {ruleVersion}
          </Typography>
        )}
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WhyPanel;
