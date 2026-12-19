import { Link } from "@mui/material";

// "Why?" of a suggested priority, on the Assistant page and in the Backlog: opens the Why? panel. `about` names the
// task for screen readers, since a list has many of these
const WhyButton = ({ about, variant = "body2", onClick }) => (
  <Link
    component="button"
    type="button"
    variant={variant}
    underline="hover"
    aria-haspopup="dialog"
    aria-label={`Why? ${about}`}
    onClick={onClick}
  >
    Why?
  </Link>
);

export default WhyButton;
