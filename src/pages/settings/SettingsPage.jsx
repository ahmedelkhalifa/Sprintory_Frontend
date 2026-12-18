import { Stack, Typography } from "@mui/material";
import PageLayout from "../../components/layouts/PageLayout";
import ProfileSettings from "../../components/settings/ProfileSettings";
import AppearanceSettings from "../../components/settings/AppearanceSettings";
import NotificationPreferences from "../../components/settings/NotificationPreferences";
import CalendarFeedsSettings from "../../components/settings/CalendarFeedsSettings";

// /settings: the user's own profile picture and preferences (color mode, notifications and calendar feeds).
// Every notification email links here (the backend's app.notifications.preferences-path).
const SettingsPage = () => (
  <PageLayout>
    <Typography component="h1" variant="h4" sx={{ fontWeight: 800, letterSpacing: "-0.04em" }}>
      Settings
    </Typography>
    <Typography color="text.secondary" sx={{ mt: 0.75, mb: 3 }}>
      Your personal preferences.
    </Typography>
    <Stack spacing={2.5}>
      <ProfileSettings />
      <AppearanceSettings />
      <NotificationPreferences />
      <CalendarFeedsSettings />
    </Stack>
  </PageLayout>
);

export default SettingsPage;
