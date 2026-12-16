import { Box, Typography } from "@mui/material";
import SectionCard from "../general/SectionCard";
import PictureField from "../general/PictureField";
import UserAvatar from "../general/UserAvatar";
import { useAuth } from "../../context/AuthContext";
import { removeMyAvatar, uploadMyAvatar } from "../../api/imagesApi";

// the backend sends firstName/lastName, the dev fake user only has name
const fullName = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || "";

// Settings → Profile: the user's avatar (images-docs.md), the face everyone in their workspaces sees. Only their own;
// it works in every workspace state.
const ProfileSettings = () => {
  const { user } = useAuth();
  const userId = user?.id ?? user?.userId;
  const name = fullName(user);

  return (
    <SectionCard title="Profile">
      <Box sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
        <PictureField
          kind="user"
          id={userId}
          round
          preview={<UserAvatar user={{ userId, firstName: name, email: user?.email }} size={72} sx={{ fontSize: 26 }} />}
          onUpload={uploadMyAvatar}
          onRemove={removeMyAvatar}
        >
          <Typography sx={{ fontWeight: 600 }} noWrap>
            {name || user?.email}
          </Typography>
          {name && user?.email && (
            <Typography variant="body2" noWrap sx={{ color: "text.secondary" }}>
              {user.email}
            </Typography>
          )}
        </PictureField>
      </Box>
    </SectionCard>
  );
};

export default ProfileSettings;
