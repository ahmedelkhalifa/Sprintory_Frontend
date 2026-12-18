import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Slider, Typography } from "@mui/material";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import { centeredOffset, clampOffset, coverScale, cropRect, zoomOffset } from "../../utils/picture";

// the square on screen, in px: fits a phone's dialog
const VIEW = 256;
const MAX_ZOOM = 3;
// an arrow key moves the picture this far
const KEY_STEP = 8;
const KEY_MOVES = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

// the cropped square as a file: WebP, which the server stores anyway; PNG where the browser can't make WebP
const toFile = (canvas) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === "image/webp") return resolve(new File([blob], "picture.webp", { type: blob.type }));
        canvas.toBlob((png) => (png ? resolve(new File([png], "picture.png", { type: "image/png" })) : reject()), "image/png");
      },
      "image/webp",
      0.92,
    );
  });

// The square crop before an avatar or logo is uploaded (the server never crops): drag (or the arrow keys) to move the
// picture, the slider to zoom; Save draws the square at most 512 px and hands it to `onSave(file)`. `round` shows an
// avatar's circle. `saving` / `error` come from the upload, so the window stays open with the message on a refusal.
// Mount it per file (it reads `file` once); a parent that shows it only while open latches it (useLatched).
const PictureCropDialog = ({ open = true, file, round = false, title, saving = false, error = "", onSave, onClose }) => {
  const [image, setImage] = useState(null); // { element, width, height }
  const [unreadable, setUnreadable] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    // a thrown-away attempt (StrictMode runs this twice) must not answer: revoking its url makes its image fail
    let active = true;
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => {
      if (!active) return;
      const { naturalWidth: width, naturalHeight: height } = element;
      const scale = coverScale(width, height, VIEW);
      setImage({ element, url, width, height });
      setUnreadable(false);
      setOffset(centeredOffset({ width: width * scale, height: height * scale }, VIEW));
    };
    element.onerror = () => {
      if (active) setUnreadable(true);
    };
    element.src = url;
    return () => {
      active = false;
      element.onload = null;
      element.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const scaleAt = (z) => (image ? coverScale(image.width, image.height, VIEW) * z : 1);
  const shownAt = (z) => ({ width: (image?.width ?? 0) * scaleAt(z), height: (image?.height ?? 0) * scaleAt(z) });
  const shown = shownAt(zoom);

  const changeZoom = (next) => {
    setOffset((prev) => clampOffset(zoomOffset(prev, zoom, next, VIEW), shownAt(next), VIEW));
    setZoom(next);
  };

  const pointerProps = image && {
    onPointerDown: (event) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { x: event.clientX, y: event.clientY, from: offset };
      setDragging(true);
    },
    onPointerMove: (event) => {
      const start = drag.current;
      if (!start) return;
      setOffset(clampOffset({ x: start.from.x + event.clientX - start.x, y: start.from.y + event.clientY - start.y }, shown, VIEW));
    },
    onPointerUp: () => {
      drag.current = null;
      setDragging(false);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
    },
    onKeyDown: (event) => {
      const move = KEY_MOVES[event.key];
      if (!move) return;
      event.preventDefault();
      setOffset((prev) => clampOffset({ x: prev.x + move[0] * KEY_STEP, y: prev.y + move[1] * KEY_STEP }, shown, VIEW));
    },
  };

  const save = async () => {
    const rect = cropRect(offset, scaleAt(zoom), VIEW);
    const canvas = document.createElement("canvas");
    canvas.width = rect.output;
    canvas.height = rect.output;
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image.element, rect.x, rect.y, rect.size, rect.size, 0, 0, rect.output, rect.output);
    onSave(await toFile(canvas));
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {(unreadable || error) && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {unreadable ? "This image could not be read." : error}
          </Alert>
        )}
        {!unreadable && (
          <>
            <Box
              {...pointerProps}
              tabIndex={image ? 0 : -1}
              role="group"
              aria-label="Picture position. Drag it, or use the arrow keys, to move it."
              sx={{
                position: "relative",
                width: VIEW,
                height: VIEW,
                mx: "auto",
                overflow: "hidden",
                borderRadius: round ? "50%" : 3,
                bgcolor: "action.hover",
                cursor: image ? (dragging ? "grabbing" : "grab") : "default",
                touchAction: "none",
                userSelect: "none",
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 3 },
              }}
            >
              {image && (
                <Box
                  component="img"
                  src={image.url}
                  alt=""
                  draggable={false}
                  sx={{ position: "absolute", top: 0, left: 0, maxWidth: "none", pointerEvents: "none" }}
                  style={{ width: shown.width, height: shown.height, transform: `translate(${offset.x}px, ${offset.y}px)` }}
                />
              )}
            </Box>
            <Typography variant="caption" sx={{ display: "block", mt: 1, textAlign: "center", color: "text.secondary" }}>
              Drag to move the picture
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1.5, px: 1 }}>
              <ZoomOutRoundedIcon fontSize="small" sx={{ color: "text.secondary" }} />
              <Slider
                size="small"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={zoom}
                disabled={!image}
                onChange={(_, value) => changeZoom(value)}
                aria-label="Zoom"
                getAriaValueText={(value) => `${Math.round(value * 100)}%`}
              />
              <ZoomInRoundedIcon fontSize="small" sx={{ color: "text.secondary" }} />
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={!image || unreadable} loading={saving}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PictureCropDialog;
