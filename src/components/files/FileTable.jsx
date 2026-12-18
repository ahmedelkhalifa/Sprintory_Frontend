import { useState } from "react";
import {
  Box,
  ButtonBase,
  Divider,
  IconButton,
  Link,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import AddLinkRoundedIcon from "@mui/icons-material/AddLinkRounded";
import ListAltOutlinedIcon from "@mui/icons-material/ListAltOutlined";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import AttachmentIcon from "../tasks/attachments/AttachmentIcon";
import AttachmentImage from "../tasks/attachments/AttachmentImage";
import { formatFileSize } from "../../utils/attachment";
import { formatDate } from "../../utils/format";
import { usedInText } from "../../utils/projectFile";
import { pressable } from "../../theme/motion";

const THUMBNAIL = 32;

// the table follows its own width (container queries), like the task Attachments table: who, when and "used in" get
// columns when there is room, else they move under the name
const WIDE = "@container (min-width: 760px)";
const wideCellSx = { display: "none", [WIDE]: { display: "table-cell" } };
const narrowOnlySx = { [WIDE]: { display: "none" } };

const headCellSx = { color: "text.secondary", fontWeight: 500, borderColor: "divider", py: 1, px: 1 };
const cellSx = { py: 1, px: 1 };
const EDGE = { pl: { xs: 2, sm: 3 } };
const EDGE_END = { pr: { xs: 1.5, sm: 2.5 } };

const uploaderName = (file) => file.uploader?.name ?? "Deleted user";

// a file's "⋯": Download and the tasks using it for everyone, Attach with EDIT_TASKS, Edit and Delete by the file's
// own `canEdit`
const FileMenu = ({ file, downloading, canAttach, canEdit, onDownload, onShowTasks, onAttach, onEdit, onDelete }) => {
  const [anchor, setAnchor] = useState(null);
  const run = (action) => () => {
    setAnchor(null);
    action(file);
  };

  return (
    <>
      <Tooltip title="More actions">
        <IconButton size="small" loading={downloading} aria-label={`Actions for ${file.fileName}`} onClick={(e) => setAnchor(e.currentTarget)}>
          <MoreHorizIcon fontSize="small" />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem onClick={run(onDownload)}>
          <ListItemIcon>
            <FileDownloadOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Download</ListItemText>
        </MenuItem>
        {file.attachedTaskCount > 0 && (
          <MenuItem onClick={run(onShowTasks)}>
            <ListItemIcon>
              <ListAltOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Tasks using it ({file.attachedTaskCount})</ListItemText>
          </MenuItem>
        )}
        {canAttach && (
          <MenuItem onClick={run(onAttach)}>
            <ListItemIcon>
              <AddLinkRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Attach to tasks</ListItemText>
          </MenuItem>
        )}
        {canEdit && (
          <MenuItem onClick={run(onEdit)}>
            <ListItemIcon>
              <EditOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Rename or describe</ListItemText>
          </MenuItem>
        )}
        {canEdit && <Divider />}
        {canEdit && (
          <MenuItem onClick={run(onDelete)} sx={{ color: "error.main" }}>
            <ListItemIcon sx={{ color: "inherit" }}>
              <DeleteOutlineRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Delete</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
};

// "3 tasks" opens the list of them; nothing for an unused file
const UsedIn = ({ file, onShowTasks }) => {
  const text = usedInText(file.attachedTaskCount);
  if (!text) return <Box component="span" sx={{ color: "text.disabled" }}>—</Box>;
  return (
    <Link component="button" type="button" variant="body2" underline="hover" onClick={() => onShowTasks(file)} sx={{ color: "inherit" }}>
      {text}
    </Link>
  );
};

// The project's files in the task Attachments' look, in the order the server sent (the tab's order menu). An image's
// name opens it (`onView`), any other file's downloads it. Names and descriptions are user input, so text only.
const FileTable = ({ files, writable, canAttach, downloadingId, onView, onDownload, onAttach, onEdit, onDelete, onShowTasks }) => (
  <Box sx={{ containerType: "inline-size" }}>
    {/* fixed layout: the header sets the widths, so a long name can't stretch the table */}
    <Table size="small" sx={{ tableLayout: "fixed" }}>
      <TableHead>
        <TableRow>
          <TableCell sx={{ ...headCellSx, ...EDGE }}>Name</TableCell>
          <TableCell sx={{ ...headCellSx, ...wideCellSx, width: 150 }}>Added by</TableCell>
          <TableCell sx={{ ...headCellSx, ...wideCellSx, width: 120 }}>Date added</TableCell>
          <TableCell sx={{ ...headCellSx, width: 84 }}>Size</TableCell>
          <TableCell sx={{ ...headCellSx, ...wideCellSx, width: 100 }}>Used in</TableCell>
          <TableCell sx={{ ...headCellSx, ...EDGE_END, width: 56 }} aria-label="Actions" />
        </TableRow>
      </TableHead>
      <TableBody>
        {files.map((file) => (
          <TableRow key={file.id} hover sx={{ "& td": { borderColor: "divider" }, "&:last-child td": { borderBottom: 0 } }}>
            <TableCell sx={{ ...cellSx, ...EDGE }}>
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, minWidth: 0 }}>
                <ButtonBase
                  onClick={() => (file.image ? onView(file) : onDownload(file))}
                  aria-label={file.image ? `Open ${file.fileName}` : `Download ${file.fileName}`}
                  sx={{
                    width: THUMBNAIL,
                    height: THUMBNAIL,
                    flexShrink: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 1,
                    overflow: "hidden",
                    border: 1,
                    borderColor: "divider",
                    ...pressable(0.95),
                  }}
                >
                  {file.image ? (
                    <AttachmentImage attachment={file} alt="" sx={{ width: THUMBNAIL, height: THUMBNAIL, objectFit: "cover", display: "block" }} />
                  ) : (
                    <AttachmentIcon attachment={file} />
                  )}
                </ButtonBase>
                <Box sx={{ minWidth: 0 }}>
                  <Link
                    component="button"
                    type="button"
                    variant="body2"
                    underline="hover"
                    onClick={() => (file.image ? onView(file) : onDownload(file))}
                    title={file.fileName}
                    sx={{ display: "block", maxWidth: "100%", color: "text.primary", fontWeight: 500, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {file.fileName}
                  </Link>
                  {file.description && (
                    <Typography variant="caption" noWrap title={file.description} sx={{ display: "block", color: "text.secondary" }}>
                      {file.description}
                    </Typography>
                  )}
                  <Typography variant="caption" noWrap sx={{ display: "block", color: "text.secondary", ...narrowOnlySx }}>
                    {uploaderName(file)} · {formatDate(file.uploadedAt)}
                    {file.attachedTaskCount > 0 && ` · used in ${usedInText(file.attachedTaskCount)}`}
                  </Typography>
                </Box>
              </Box>
            </TableCell>
            <TableCell sx={{ ...cellSx, ...wideCellSx, color: "text.secondary" }}>
              <Typography variant="body2" noWrap title={uploaderName(file)}>
                {uploaderName(file)}
              </Typography>
            </TableCell>
            <TableCell sx={{ ...cellSx, ...wideCellSx, color: "text.secondary", whiteSpace: "nowrap" }}>{formatDate(file.uploadedAt)}</TableCell>
            <TableCell sx={{ ...cellSx, color: "text.secondary", whiteSpace: "nowrap" }}>{formatFileSize(file.sizeBytes)}</TableCell>
            <TableCell sx={{ ...cellSx, ...wideCellSx, color: "text.secondary", whiteSpace: "nowrap" }}>
              <UsedIn file={file} onShowTasks={onShowTasks} />
            </TableCell>
            <TableCell sx={{ ...cellSx, ...EDGE_END, textAlign: "right" }}>
              <FileMenu
                file={file}
                downloading={downloadingId === file.id}
                canAttach={canAttach}
                canEdit={writable && file.canEdit}
                onDownload={onDownload}
                onShowTasks={onShowTasks}
                onAttach={onAttach}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Box>
);

export default FileTable;
