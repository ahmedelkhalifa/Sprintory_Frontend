import { Button, Paper, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

// a message in place of the Allocations or Workload page (not found, no access), with the way back
const PageMessage = ({ title, text, onBack }) => (
  <Paper elevation={0} sx={{ p: 4, textAlign: "center", border: 1, borderColor: "divider", borderRadius: 2 }}>
    <Typography variant="h6" sx={{ mb: 1 }}>
      {title}
    </Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
      {text}
    </Typography>
    <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={onBack}>
      Back to Overview
    </Button>
  </Paper>
);

export default PageMessage;
