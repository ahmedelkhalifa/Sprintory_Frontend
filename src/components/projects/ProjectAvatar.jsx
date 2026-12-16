import { Avatar } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { usePicture } from "../../hooks/usePicture";

// theme colors the avatars rotate through
const TONES = ["primary", "success", "secondary", "warning"];

// pick a color from the project's id, so a project always keeps the same color
const toneFor = (seed = "") => {
  let hash = 0;
  for (const ch of String(seed)) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return TONES[Math.abs(hash) % TONES.length];
};

// Square project icon: the logo the project uploaded (images-docs.md, filling the tile), else the first letters of
// the project key on a tint (like Jira)
const ProjectAvatar = ({ project, size = 40, sx }) => {
  const { id, key = "", name = "" } = project;
  const logo = usePicture("project", id);
  const tone = toneFor(id ?? key);
  const letters = (key || name).slice(0, 2).toUpperCase();

  return (
    <Avatar
      variant="rounded"
      src={logo ?? undefined}
      alt={logo ? "" : undefined}
      sx={(theme) => ({
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: size < 32 ? 1 : 1.5,
        fontSize: size * 0.36,
        fontWeight: 700,
        bgcolor: logo ? "background.paper" : alpha(theme.palette[tone].main, 0.15),
        color: "text.primary",
        // a logo on white needs its edge
        ...(logo && { border: 1, borderColor: "divider" }),
        ...sx,
      })}
    >
      {letters}
    </Avatar>
  );
};

export default ProjectAvatar;
