import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import BlockIcon from "@mui/icons-material/Block";
import ApplyButton from "./ApplyButton";
import WhyButton from "./WhyButton";
import { TASK_PRIORITIES } from "../../constants/tasks";
import { insightScore } from "../../utils/insight";
import { priorityActionLinks } from "../../utils/priority";
import { taskPath } from "../../utils/task";

const Level = ({ priority }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
    <priority.Icon fontSize="small" sx={{ color: priority.tone }} />
    <Typography component="span" variant="body2">
      {priority.label}
    </Typography>
  </Box>
);

// "Medium → Highest", or only the priority it has when nothing higher is suggested
const PriorityChange = ({ row }) => {
  const current = TASK_PRIORITIES[row.currentPriority];
  const suggested = TASK_PRIORITIES[row.suggestedPriority];
  const label = row.mismatch
    ? `${current.label} priority, ${suggested.label} suggested`
    : `${current.label} priority, nothing higher suggested`;

  return (
    <Box role="img" aria-label={label} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      <Level priority={current} />
      {row.mismatch && (
        <>
          <ArrowForwardRoundedIcon sx={{ fontSize: 16, color: "text.secondary" }} />
          <Level priority={suggested} />
        </>
      )}
    </Box>
  );
};

// One scored task in the Assistant page's Priorities section (PMP-197): its priority and the suggested one, its score,
// the task, what to finish first when it's blocked, then "Why?", the suggested actions as links to where they are done
// by hand, and the caller's own `action` (Dismiss / Undo)
const PriorityRow = ({ row, workspace, project, px, divider, onWhy, action, applies = [], skipApplyable = false }) => (
  <Box component="li" sx={{ listStyle: "none", px, py: 1.5, ...(divider && { borderBottom: 1, borderColor: "divider" }) }}>
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.5 }}>
      <PriorityChange row={row} />
      <Typography variant="caption" sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
        {insightScore(row.score)}
        {row.dismissed && " · Dismissed by you"}
      </Typography>
    </Box>

    <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 500, overflowWrap: "anywhere" }}>
      <Link component={RouterLink} to={taskPath(workspace, project, row.taskId)} color="inherit" underline="hover">
        <Box component="span" sx={{ color: "text.secondary", fontWeight: 400, mr: 1 }}>
          {row.key}
        </Box>
        {row.title}
      </Link>
    </Typography>

    {row.blocked && (
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, mt: 0.5 }}>
        <BlockIcon sx={{ fontSize: 16, color: "error.main", flexShrink: 0 }} />
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Blocked. {row.hint}
        </Typography>
      </Box>
    )}

    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 0.5, mt: 0.5, minHeight: 28 }}>
      <WhyButton about={`${row.key} ${row.title}`} onClick={() => onWhy(row)} />
      {priorityActionLinks(row, workspace, project, { skipApplyable }).map((link) => (
        <Link
          key={link.label}
          component={RouterLink}
          to={link.to}
          variant="body2"
          underline="hover"
          aria-label={`${link.label}: ${row.key}`}
        >
          {link.label}
        </Link>
      ))}
      {applies.map((apply, index) => (
        <ApplyButton key={`${index}:${apply.label}`} apply={apply} about={`${row.key} ${row.title}`} />
      ))}
      {action}
    </Box>
  </Box>
);

export default PriorityRow;
