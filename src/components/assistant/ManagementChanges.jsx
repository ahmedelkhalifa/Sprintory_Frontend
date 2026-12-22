import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import ClampedContent from "../general/ClampedContent";
import { ChangeRow, ItemTitle, NoteLine, PlainValue, WasNow } from "./ProposalParts";
import { sourceLink } from "../../utils/insight";
import {
  MANAGEMENT_ACTIONS,
  hasResultPage,
  isMixedBatch,
  itemAction,
  managementRows,
  resultInputs,
  resultWarning,
} from "../../utils/managementProposal";
import { proposalItems } from "../../utils/proposal";

const Value = ({ row }) => {
  if (row.list) {
    return (
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {row.list.map((line, index) => (
          <Typography key={index} component="li" variant="body2" sx={{ listStyle: "none", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
            {line}
          </Typography>
        ))}
      </Box>
    );
  }
  if (row.warning) return <NoteLine>{row.proposed}</NoteLine>;
  if (!row.arrow) return <PlainValue>{row.proposed}</PlainValue>;
  return <WasNow was={row.current} now={row.proposed} />;
};

// a field row whose long value folds
const Row = ({ label, children }) => (
  <ChangeRow label={label}>
    <ClampedContent maxHeight={180} moreLabel="Show all" lessLabel="Show less">
      {children}
    </ClampedContent>
  </ChangeRow>
);

/**
 * One item of a planning or management proposal (PMP-201): its name, its action in a mixed batch, and what changes, in
 * the words of the screen where it's done by hand (managementRows). All plain text. `title` replaces the name (a link
 * once it's applied).
 */
export const ManagementChanges = ({ proposal, index, template, title }) => (
  <Box>
    {isMixedBatch(proposal) && (
      <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
        {MANAGEMENT_ACTIONS[itemAction(proposal, index).type] ?? itemAction(proposal, index).type}
      </Typography>
    )}
    <ItemTitle label={proposalItems(proposal)[index]?.label}>{title}</ItemTitle>
    {managementRows(proposal, index, template).map((row, i) => (
      <Row key={`${row.field}:${i}`} label={row.label}>
        <Value row={row} />
      </Row>
    ))}
  </Box>
);

/**
 * "Applied": every item with what was changed, what the person chose on the card, a link to the result and the service's
 * warning (an allocation over 100%). A management proposal is applied whole, so no item is ever missing here.
 */
export const ManagementResults = ({ proposal, template, onLeave }) => (
  <Box component="ul" aria-label="Applied changes" sx={{ m: 0, p: 0 }}>
    {(proposal.results ?? []).map((result, position, all) => {
      const to = hasResultPage(proposal) ? sourceLink(result.source) : null;
      const label = proposalItems(proposal)[result.item]?.label ?? "";
      const link = to && (
        <Link component={RouterLink} to={to} underline="hover" onClick={onLeave}>
          {result.source.label}
        </Link>
      );
      // the task or sprint itself is the title; a page like "Board" stands beside the item's own name
      const same = to && result.source.label.startsWith(label);
      return (
        <Box
          component="li"
          key={result.item}
          sx={{ listStyle: "none", py: 1, ...(position < all.length - 1 && { borderBottom: 1, borderColor: "divider" }) }}
        >
          <ManagementChanges
            proposal={proposal}
            index={result.item}
            template={template}
            title={
              link &&
              (same ? (
                link
              ) : (
                <>
                  {label} · {link}
                </>
              ))
            }
          />
          {resultInputs(proposal, result).map((input) => (
            <Row key={input.name} label={input.label}>
              <PlainValue>{input.value}</PlainValue>
            </Row>
          ))}
          {result.warning && <NoteLine>{resultWarning(result.warning)}</NoteLine>}
        </Box>
      );
    })}
  </Box>
);
