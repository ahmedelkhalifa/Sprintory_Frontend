import { useId } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ApplyButton from "./ApplyButton";
import { SeverityChip } from "./InsightRow";
import SourceList from "./SourceList";
import { useLatched } from "../../hooks/useLatched";
import { applyActionText, canApplyAction } from "../../utils/proposal";
import {
  factorContribution,
  factorValue,
  factorWeight,
  insightActionPath,
  insightScore,
  insightSubjectLabel,
  insightTypeLabel,
} from "../../utils/insight";

const headCell = { fontWeight: 600, color: "text.secondary", whiteSpace: "nowrap" };
const numberCell = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

const Part = ({ title, children }) => (
  <Box component="section" sx={{ mt: 3 }}>
    <Typography variant="subtitle2" component="h3" sx={{ mb: 0.5 }}>
      {title}
    </Typography>
    {children}
  </Box>
);

const FactorsTable = ({ factors }) => (
  <TableContainer>
    <Table size="small" sx={{ "& td, & th": { px: 1 } }}>
      <TableHead>
        <TableRow>
          <TableCell sx={headCell}>Factor</TableCell>
          <TableCell sx={headCell}>Value</TableCell>
          <TableCell sx={headCell} align="right">
            Weight
          </TableCell>
          <TableCell sx={headCell} align="right">
            Contribution
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {/* a rule may name two factors the same, and the list never changes while it's open */}
        {factors.map((factor, index) => (
          <TableRow key={index}>
            <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere" }}>
              {factor.label}
            </TableCell>
            <TableCell sx={{ overflowWrap: "anywhere" }}>{factorValue(factor.value)}</TableCell>
            <TableCell align="right" sx={numberCell}>
              {factorWeight(factor.weight)}
            </TableCell>
            <TableCell align="right" sx={numberCell}>
              {factorContribution(factor.contribution)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

// "Why?" (PMP-194): the one explanation window of every insight, for the Overview's card and the Assistant page, and
// later the risk markers and proposals. It shows the numbers the rule used exactly as the backend sent them and never
// adds them up itself. The suggested actions are only advice here: nothing in this window changes the project.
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
      <DialogTitle id={titleId} sx={{ pb: 1, overflowWrap: "anywhere" }}>
        {shown.title}
        {/* who or what it is about, inside the title so the dialog's name says it too */}
        {subject && (
          <Typography component="span" variant="body2" sx={{ display: "block", color: "text.secondary", fontWeight: 400 }}>
            {subject}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1, rowGap: 0.5 }}>
          {/* a scored task (PMP-197) comes without one */}
          {shown.severity && <SeverityChip severity={shown.severity} />}
          <Typography variant="body2" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
            {insightTypeLabel(shown.type)} · {insightScore(shown.score)}
          </Typography>
        </Box>

        <Part title="What it is based on">
          {factors.length > 0 ? (
            <FactorsTable factors={factors} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              No factors were given.
            </Typography>
          )}
        </Part>

        {sources.length > 0 && (
          <Part title="Sources">
            <SourceList sources={sources} onOpen={onClose} />
          </Part>
        )}

        {actions.length > 0 && (
          <Part title="What you could do">
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {actions.map((action, index) => {
                // each action has its own page (a column's actions share a label but not a task)
                const to = workspace && project ? insightActionPath(action, workspace, project) : null;
                // Apply opens the proposal card (PMP-200); the link to the task stays beside it
                const applyable = onApply && canApplyAction(action);
                return (
                  <Typography
                    key={index}
                    component="li"
                    variant="body2"
                    sx={{ overflowWrap: "anywhere", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.5, py: applyable ? 0.25 : 0 }}
                  >
                    {to ? (
                      <Link component={RouterLink} to={to} underline="hover" onClick={onClose}>
                        {action.label}
                      </Link>
                    ) : (
                      action.label
                    )}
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
                  </Typography>
                );
              })}
            </Box>
            <Typography variant="caption" component="p" sx={{ mt: 0.75, color: "text.secondary" }}>
              Nothing changes until you apply a suggestion, after a preview, or make the change yourself.
            </Typography>
          </Part>
        )}

        {ruleVersion && (
          <Typography variant="caption" component="p" sx={{ mt: 3, color: "text.secondary", overflowWrap: "anywhere" }}>
            Rule version: {ruleVersion}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WhyPanel;
