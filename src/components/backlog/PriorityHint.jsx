import { Box, Typography } from "@mui/material";
import WhyButton from "../assistant/WhyButton";
import { TASK_PRIORITIES } from "../../constants/tasks";

// "Suggested: High · Why?" under a row's title (PMP-197), only for a task whose priority should go up. A click on the
// words opens the task like the rest of the row; "Why?" opens the explanation instead
const PriorityHint = ({ suggestion, onWhy }) => {
  const { label, Icon, tone } = TASK_PRIORITIES[suggestion.suggestedPriority];

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pb: 0.75, color: "text.secondary", whiteSpace: "nowrap" }}>
      <Typography variant="caption">Suggested:</Typography>
      <Icon sx={{ fontSize: 16, color: tone }} />
      <Typography variant="caption" sx={{ mr: 0.5 }}>
        {label}
      </Typography>
      <WhyButton
        variant="caption"
        about={`${label} priority suggested for ${suggestion.key}`}
        onClick={(e) => {
          e.stopPropagation();
          onWhy?.(suggestion);
        }}
      />
    </Box>
  );
};

export default PriorityHint;
