import { useRef, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import PictureCropDialog from "./PictureCropDialog";
import { bumpPicture, usePicture } from "../../hooks/usePicture";
import { useLatched } from "../../hooks/useLatched";
import { useSubmit } from "../../hooks/useSubmit";
import { PICTURE_ACCEPT, PICTURE_ERROR_MESSAGES, pictureFileProblem } from "../../utils/picture";

// An avatar or logo setting (images-docs.md): the picture as it shows (`preview`, the place's own avatar component at
// a large size), then Upload / Change and Remove. A picked file is checked, cropped to a square in PictureCropDialog
// and sent with `onUpload(file)`; `onRemove()` goes back to initials. After either, every copy on screen reloads
// (bumpPicture). `noun` is "picture" or "logo"; `disabled` hides the buttons and shows `disabledText` instead.
// `children` (a name, an email) sit beside the picture, above the buttons.
const PictureField = ({ kind, id, noun = "picture", round = false, preview, onUpload, onRemove, disabled = false, disabledText, children }) => {
  const picture = usePicture(kind, id);
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const shownFile = useLatched(file);
  const [problem, setProblem] = useState("");
  const upload = useSubmit(PICTURE_ERROR_MESSAGES);
  const remove = useSubmit(PICTURE_ERROR_MESSAGES);

  const choose = (event) => {
    const picked = event.target.files[0];
    event.target.value = ""; // so the same file can be picked again
    if (!picked) return;
    remove.clearError();
    upload.clearError();
    const found = pictureFileProblem(picked);
    setProblem(found);
    if (!found) setFile(picked);
  };

  const save = async (cropped) => {
    const { ok } = await upload.run(() => onUpload(cropped));
    if (!ok) return;
    bumpPicture(kind, id);
    setFile(null);
  };

  const drop = async () => {
    setProblem("");
    const { ok } = await remove.run(onRemove);
    if (ok) bumpPicture(kind, id);
  };

  const error = problem || remove.error;
  const caption = disabled ? disabledText : `PNG, JPEG or WebP. You can crop it before it's saved.`;

  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        {preview}
        <Box sx={{ minWidth: 0 }}>
          {children}
          {!disabled && (
            <Stack direction="row" spacing={1} sx={{ mt: children ? 1 : 0 }}>
              <Button variant="outlined" size="small" onClick={() => input.current.click()} disabled={remove.submitting}>
                {picture ? `Change ${noun}` : `Upload ${noun}`}
              </Button>
              {picture && (
                <Button size="small" color="inherit" onClick={drop} loading={remove.submitting}>
                  Remove
                </Button>
              )}
            </Stack>
          )}
          {caption && (
            <Typography variant="caption" sx={{ display: "block", mt: 0.75, color: "text.secondary" }}>
              {caption}
            </Typography>
          )}
        </Box>
      </Box>
      {error && (
        <Alert severity="error" onClose={() => { setProblem(""); remove.clearError(); }} sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      )}
      {!disabled && <input ref={input} type="file" hidden accept={PICTURE_ACCEPT} onChange={choose} />}
      {shownFile && (
        <PictureCropDialog
          key={`${shownFile.name}-${shownFile.lastModified}-${shownFile.size}`}
          open={Boolean(file)}
          file={shownFile}
          round={round}
          title={round ? "Crop your picture" : `Crop the ${noun}`}
          saving={upload.submitting}
          error={upload.error}
          onSave={save}
          onClose={() => {
            setFile(null);
            upload.clearError();
          }}
        />
      )}
    </Box>
  );
};

export default PictureField;
