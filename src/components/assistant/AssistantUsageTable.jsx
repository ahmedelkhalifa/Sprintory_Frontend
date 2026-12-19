import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import { formatTokens } from "../../utils/assistant";

const NUMBER_CELL = { textAlign: "right", whiteSpace: "nowrap" };

// one of the usage lists: rows `{ calls, promptTokens, completionTokens, totalTokens }` plus a name, in the order the
// server sent (biggest first). Names are the stored ones ("Deleted project", "Deleted user" come from the server)
const AssistantUsageTable = ({ title, nameLabel, rows, nameOf, idOf }) => (
  <>
    <Typography sx={{ fontWeight: 600, mt: 2, mb: 0.5 }}>{title}</Typography>
    {rows.length === 0 ? (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>No usage this month.</Typography>
    ) : (
      <TableContainer>
        <Table size="small" aria-label={title}>
          <TableHead>
            <TableRow>
              <TableCell>{nameLabel}</TableCell>
              <TableCell sx={NUMBER_CELL}>Calls</TableCell>
              <TableCell sx={NUMBER_CELL}>Prompt</TableCell>
              <TableCell sx={NUMBER_CELL}>Answer</TableCell>
              <TableCell sx={NUMBER_CELL}>Total</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={idOf(row)}>
                <TableCell sx={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {nameOf(row)}
                </TableCell>
                <TableCell sx={NUMBER_CELL}>{formatTokens(row.calls)}</TableCell>
                <TableCell sx={NUMBER_CELL}>{formatTokens(row.promptTokens)}</TableCell>
                <TableCell sx={NUMBER_CELL}>{formatTokens(row.completionTokens)}</TableCell>
                <TableCell sx={{ ...NUMBER_CELL, fontWeight: 600 }}>{formatTokens(row.totalTokens)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    )}
  </>
);

export default AssistantUsageTable;
