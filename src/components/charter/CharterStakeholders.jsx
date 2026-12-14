import { useImperativeHandle, useState } from "react";
import {
  Box,
  IconButton,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import OverviewSection, { CardAction } from "../projects/overview/OverviewSection";
import { CARD_PX } from "../projects/overview/cardLayout";
import QuietChip from "../general/QuietChip";
import OverviewEmpty from "../projects/overview/OverviewEmpty";
import ConfirmDialog from "../general/ConfirmDialog";
import ShowAllRow from "../general/ShowAllRow";
import StakeholderDialog from "./StakeholderDialog";
import LinkedUserLink from "./LinkedUserLink";
import { deleteStakeholder } from "../../api/charterApi";
import { useSubmit } from "../../hooks/useSubmit";
import { useLatched } from "../../hooks/useLatched";
import { CHARTER_ERROR_MESSAGES, STAKEHOLDER_LEVEL_LABEL } from "../../constants/charter";
import { safeHref } from "../../utils/richText";

// 16px above the column names, so they sit apart from the tab bar's line above them
const headCellSx = { color: "text.secondary", fontWeight: 500, borderColor: "divider", whiteSpace: "nowrap", pt: 2, pb: 1 };

// the table starts with this many rows; "Show all" opens the rest
const SHOWN_AT_FIRST = 10;
// on phones only the name column stays; the rest moves under the name
const wide = { display: { xs: "none", md: "table-cell" } };
const medium = { display: { xs: "none", sm: "table-cell" } };

// a level is a plain value, not a state: a neutral quiet chip (no red "High"), the word says it
const Level = ({ value }) => (value ? <QuietChip>{STAKEHOLDER_LEVEL_LABEL[value] ?? value}</QuietChip> : <Muted>—</Muted>);

const Muted = ({ children }) => (
  <Typography component="span" variant="body2" color="text.secondary">
    {children}
  </Typography>
);

// a long address wraps after its "@" (name@ / domain.com), and breaks inside a part only when that part alone
// is wider than the column
const EmailText = ({ value }) => {
  const at = value.lastIndexOf("@");
  if (at < 1) return value;
  return (
    <>
      {value.slice(0, at + 1)}
      <wbr />
      {value.slice(at + 1)}
    </>
  );
};

// a mailto link only for an address that is one (the backend checked it; this keeps odd values as text)
const Email = ({ value }) => {
  if (!value) return <Muted>—</Muted>;
  const href = safeHref(`mailto:${value}`);
  return href ? (
    <Link href={href} underline="hover" sx={{ overflowWrap: "break-word" }}>
      <EmailText value={value} />
    </Link>
  ) : (
    <Typography variant="body2" sx={{ overflowWrap: "break-word" }}>
      <EmailText value={value} />
    </Typography>
  );
};

// The stakeholder register: name (linked to the workspace user's profile when there is one), organization,
// role, interest, influence and contact email. Contact details stay in this tab, which only project members can
// open (the backend's 404 for everyone else); nothing here goes into a shared store. `editable` shows the actions.
// `titled` false: under a tab that already names it (CharterRecords), so no header at all: the tab bar holds
// "Add stakeholder" and opens the window through `ref.current.add()`.
const CharterStakeholders = ({ ref, project, workspace, stakeholders, editable, onChanged, onNotice, titled = true }) => {
  const [dialog, setDialog] = useState(null); // { type: "add" | "edit" | "delete", stakeholder? }
  useImperativeHandle(ref, () => ({ add: () => setDialog({ type: "add" }) }), []);
  const shown = useLatched(dialog);
  const remove = useSubmit(CHARTER_ERROR_MESSAGES);
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? stakeholders : stakeholders.slice(0, SHOWN_AT_FIRST);

  const close = () => {
    setDialog(null);
    remove.clearError();
  };

  // after an add the table opens, so the new row is in view wherever it lands
  const saved = (text, { added = false } = {}) => {
    setDialog(null);
    if (added) setExpanded(true);
    onNotice(text);
    onChanged();
  };

  const confirmDelete = async () => {
    const { ok } = await remove.run(() => deleteStakeholder(project.id, dialog.stakeholder.id));
    if (ok) saved(`${dialog.stakeholder.name} was removed from the stakeholders.`);
  };

  return (
    <OverviewSection
      title={titled ? "Stakeholders" : undefined}
      count={titled ? stakeholders.length : undefined}
      action={
        titled &&
        editable && (
          <CardAction startIcon={<AddRoundedIcon />} onClick={() => setDialog({ type: "add" })}>
            Add stakeholder
          </CardAction>
        )
      }
    >
      {stakeholders.length === 0 ? (
        <OverviewEmpty
          pt={titled ? 1 : 2.5}
          title="No stakeholders recorded yet."
          hint={
            editable
              ? "Add the sponsor, clients and anyone else with a stake in the project. They don't need an account."
              : "The Project Manager records who has a stake in the project here."
          }
        />
      ) : (
        <TableContainer sx={{ mt: titled ? 1 : 0 }}>
          <Table size="small" aria-label="Stakeholder register">
            <TableHead>
              <TableRow>
                <TableCell sx={{ ...headCellSx, pl: CARD_PX }}>Name</TableCell>
                <TableCell sx={{ ...headCellSx, ...wide }}>Organization</TableCell>
                <TableCell sx={{ ...headCellSx, ...medium }}>Role</TableCell>
                <TableCell sx={{ ...headCellSx, ...medium }}>Interest</TableCell>
                <TableCell sx={{ ...headCellSx, ...medium }}>Influence</TableCell>
                <TableCell sx={{ ...headCellSx, ...wide }}>Contact</TableCell>
                {editable && (
                  <TableCell sx={{ ...headCellSx, pr: CARD_PX, position: "relative" }} align="right">
                    {/* named for screen readers only */}
                    <Box
                      component="span"
                      sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}
                    >
                      Actions
                    </Box>
                  </TableCell>
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((stakeholder) => (
                // no hover fill: a row doesn't open anything (its actions are the buttons on the right)
                <TableRow
                  key={stakeholder.id}
                  sx={{ "& td": { borderColor: "divider", py: 1.25 }, "&:last-child td": { border: 0 }, verticalAlign: "top" }}
                >
                  <TableCell sx={{ pl: CARD_PX, minWidth: 160 }}>
                    <Typography variant="body2" component="div" sx={{ fontWeight: 600, wordBreak: "break-word" }}>
                      {stakeholder.linkedUserId != null ? (
                        <LinkedUserLink workspace={workspace} userId={stakeholder.linkedUserId} userName={stakeholder.linkedUserName}>
                          {stakeholder.name}
                        </LinkedUserLink>
                      ) : (
                        stakeholder.name
                      )}
                    </Typography>
                    {stakeholder.linkedUserId != null && (
                      <Typography variant="caption" color="text.secondary" component="div">
                        Sprintory user: {stakeholder.linkedUserName}
                      </Typography>
                    )}
                    {/* phones: what the hidden columns show */}
                    <Box sx={{ display: { xs: "block", md: "none" }, mt: 0.5 }}>
                      {[stakeholder.organization, stakeholder.projectRole].filter(Boolean).length > 0 && (
                        <Typography variant="caption" color="text.secondary" component="div" sx={{ display: { sm: "none" } }}>
                          {[stakeholder.organization, stakeholder.projectRole].filter(Boolean).join(" · ")}
                        </Typography>
                      )}
                      {stakeholder.organization && (
                        <Typography variant="caption" color="text.secondary" component="div" sx={{ display: { xs: "none", sm: "block" } }}>
                          {stakeholder.organization}
                        </Typography>
                      )}
                      {stakeholder.contactEmail && (
                        <Box sx={{ typography: "caption" }}>
                          <Email value={stakeholder.contactEmail} />
                        </Box>
                      )}
                      {(stakeholder.interest || stakeholder.influence) && (
                        <Box sx={{ display: { xs: "flex", sm: "none" }, gap: 0.75, mt: 0.75, flexWrap: "wrap" }}>
                          {stakeholder.interest && <QuietChip>Interest: {STAKEHOLDER_LEVEL_LABEL[stakeholder.interest]}</QuietChip>}
                          {stakeholder.influence && <QuietChip>Influence: {STAKEHOLDER_LEVEL_LABEL[stakeholder.influence]}</QuietChip>}
                        </Box>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell sx={wide}>
                    {stakeholder.organization ? <Typography variant="body2">{stakeholder.organization}</Typography> : <Muted>—</Muted>}
                  </TableCell>
                  <TableCell sx={medium}>
                    {stakeholder.projectRole ? <Typography variant="body2">{stakeholder.projectRole}</Typography> : <Muted>—</Muted>}
                  </TableCell>
                  <TableCell sx={medium}>
                    <Level value={stakeholder.interest} />
                  </TableCell>
                  <TableCell sx={medium}>
                    <Level value={stakeholder.influence} />
                  </TableCell>
                  <TableCell sx={{ ...wide, maxWidth: 240 }}>
                    <Email value={stakeholder.contactEmail} />
                  </TableCell>
                  {editable && (
                    <TableCell align="right" sx={{ pr: { xs: 1.5, sm: 2.5 }, whiteSpace: "nowrap" }}>
                      <Tooltip title="Edit">
                        <IconButton size="small" aria-label={`Edit ${stakeholder.name}`} onClick={() => setDialog({ type: "edit", stakeholder })}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove">
                        <IconButton
                          size="small"
                          aria-label={`Remove ${stakeholder.name}`}
                          onClick={() => setDialog({ type: "delete", stakeholder })}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {/* outside the table's container, so it doesn't scroll sideways with a wide table */}
      {stakeholders.length > SHOWN_AT_FIRST && (
        <ShowAllRow px={CARD_PX} expanded={expanded} total={stakeholders.length} noun="stakeholders" onToggle={() => setExpanded((open) => !open)} />
      )}

      {/* rendered from `shown` (kept a moment after closing, so the window can play its close) */}
      {(shown?.type === "add" || shown?.type === "edit") && (
        <StakeholderDialog
          open={dialog?.type === shown.type}
          projectId={project.id}
          workspaceId={workspace.id}
          stakeholder={shown.stakeholder ?? null}
          onClose={close}
          onSaved={(result) =>
            shown.type === "add"
              ? saved(`${result.name} was added to the stakeholders.`, { added: true })
              : saved("Stakeholder saved.")
          }
        />
      )}
      {shown?.type === "delete" && (
        <ConfirmDialog
          open={dialog?.type === "delete"}
          tone="danger"
          title="Remove stakeholder?"
          message={`${shown.stakeholder.name} will be removed from the stakeholder register. This can't be undone.`}
          confirmLabel="Remove"
          loading={remove.submitting}
          error={remove.error}
          onConfirm={confirmDelete}
          onClose={close}
        />
      )}
    </OverviewSection>
  );
};

export default CharterStakeholders;
