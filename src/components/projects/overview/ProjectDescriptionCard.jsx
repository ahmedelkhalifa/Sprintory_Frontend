import { Box, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import OverviewSection, { CardAction } from "./OverviewSection";
import { CARD_PX } from "./cardLayout";
import ClampedContent from "../../general/ClampedContent";

// 8 lines of the 14px body at line-height 1.6, the same fold as a task's description
const FOLD_HEIGHT = 180;

// The project's description (plain text, line breaks kept) at the top of the Overview, the same card as the
// charter sections under it; a long one folds after 8 lines with "Show full description", like a task's.
// Edit opens the Edit project window, which also changes the name.
const ProjectDescriptionCard = ({ project, canEdit, onEdit }) => (
  <OverviewSection
    title="Description"
    action={
      canEdit && (
        <CardAction startIcon={<EditOutlinedIcon />} onClick={onEdit}>
          Edit
        </CardAction>
      )
    }
  >
    <Box sx={{ px: CARD_PX, pt: 1, pb: 3 }}>
      {project.description ? (
        // keyed by the text, so an edited description starts folded again
        <ClampedContent key={project.description} maxHeight={FOLD_HEIGHT} moreLabel="Show full description" lessLabel="Show less">
          <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{project.description}</Typography>
        </ClampedContent>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No description yet.
        </Typography>
      )}
    </Box>
  </OverviewSection>
);

export default ProjectDescriptionCard;
