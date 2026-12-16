import { Avatar } from "@mui/material";
import { initials, memberLabel } from "../../utils/people";
import { usePicture } from "../../hooks/usePicture";

// theme colors dark enough for white initials to stay readable
const TONES = ["avatar.blue", "avatar.navy", "avatar.green", "avatar.slate"];

// pick a color from the user's id or name, so the same person always gets the same color
const colorFor = (seed = "") => {
  let hash = 0;
  for (const ch of String(seed)) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return TONES[Math.abs(hash) % TONES.length];
};

// Round avatar: the picture the user uploaded (images-docs.md, loaded by id), else their initials on a theme color.
// `user` is a member response ({ userId, firstName, lastName, email }); without a userId it's always initials
const UserAvatar = ({ user, size = 36, sx }) => {
  const label = memberLabel(user);
  const picture = usePicture("user", user.userId);

  return (
    <Avatar
      src={picture ?? undefined}
      alt={label}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        fontWeight: 600,
        bgcolor: colorFor(user.userId ?? label),
        color: "common.white",
        ...sx,
      }}
    >
      {initials(label)}
    </Avatar>
  );
};

export default UserAvatar;
