import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import { closedText, completionRate, formatPoints, velocityRows } from "../../utils/velocity";

// The velocity chart's numbers as a table, oldest sprint first like the bars: the tooltip needs a pointer, this
// doesn't (keyboard, screen readers, phones), and it's easy to copy the numbers from
const VelocityTable = ({ velocity }) => (
  <TableContainer>
    <Table size="small" aria-label="Velocity by sprint">
      <TableHead>
        <TableRow>
          <TableCell>Sprint</TableCell>
          <TableCell>Closed</TableCell>
          <TableCell align="right">Committed</TableCell>
          <TableCell align="right">Completed</TableCell>
          <TableCell align="right">Done</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {velocityRows(velocity).map((row) => (
          <TableRow key={row.id}>
            <TableCell component="th" scope="row">
              {row.name}
            </TableCell>
            <TableCell>{closedText(row.completedAt).replace(/^Closed /, "") || "—"}</TableCell>
            <TableCell align="right">{formatPoints(row.committed)}</TableCell>
            <TableCell align="right">{formatPoints(row.completed)}</TableCell>
            <TableCell align="right">{completionRate(row) ?? "—"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

export default VelocityTable;
