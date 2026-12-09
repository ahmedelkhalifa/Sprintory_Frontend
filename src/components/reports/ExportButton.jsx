import { useId, useRef, useState } from "react";
import { Alert, Button, ListItemText, Menu, MenuItem, Snackbar } from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { saveBlob } from "../../utils/download";
import { EXPORT_FORMATS, exportErrorMessage } from "../../utils/reportExport";

// The reports' "Export" button (PMP-56 / PMP-181), the same on all six: a menu with PDF and CSV. `onExport(format)`
// asks the backend for the file with the report's current filters (exportsApi) and answers { blob, fileName }; the
// file is saved only once all of it has arrived, so a failure never leaves a partial download. While a file is being
// made the button shows it and takes no second click; a refusal shows the server's message.
const ExportButton = ({ onExport, disabled = false, label = "Export", sx }) => {
  const menuId = useId();
  const [anchor, setAnchor] = useState(null);
  const [pending, setPending] = useState(null); // the format being exported
  const [error, setError] = useState("");
  // a second click before React re-renders is ignored too
  const busy = useRef(false);

  const run = async (format) => {
    setAnchor(null);
    if (busy.current) return;
    busy.current = true;
    setPending(format);
    setError("");
    try {
      const { blob, fileName } = await onExport(format);
      saveBlob(blob, fileName);
    } catch (err) {
      setError(exportErrorMessage(err));
    } finally {
      busy.current = false;
      setPending(null);
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<FileDownloadOutlinedIcon />}
        endIcon={pending ? undefined : <KeyboardArrowDownIcon />}
        loading={Boolean(pending)}
        loadingPosition="start"
        disabled={disabled}
        aria-haspopup="menu"
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ flexShrink: 0, ...sx }}
      >
        {pending ? `Exporting ${EXPORT_FORMATS[pending].label}…` : label}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {Object.values(EXPORT_FORMATS).map((format) => (
          <MenuItem key={format.value} onClick={() => run(format.value)} sx={{ minWidth: 260 }}>
            <ListItemText primary={format.label} secondary={format.description} />
          </MenuItem>
        ))}
      </Menu>
      <Snackbar open={Boolean(error)} autoHideDuration={8000} onClose={() => setError("")}>
        {error ? (
          <Alert severity="error" variant="filled" onClose={() => setError("")} sx={{ maxWidth: 520 }}>
            {error}
          </Alert>
        ) : undefined}
      </Snackbar>
    </>
  );
};

export default ExportButton;
