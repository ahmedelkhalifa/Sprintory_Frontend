import { Typography } from "@mui/material";

// a small uppercase heading over a group of a task's details ("People", "Schedule")
const DetailSubhead = ({ children, sx }) => (
  <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: "block", mb: 0.25, ...sx }}>
    {children}
  </Typography>
);

export default DetailSubhead;
