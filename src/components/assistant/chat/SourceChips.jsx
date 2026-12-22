import { Link as RouterLink } from "react-router-dom";
import { Box, Chip } from "@mui/material";
import CheckBoxOutlined from "@mui/icons-material/CheckBoxOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import PersonOutlineRounded from "@mui/icons-material/PersonOutlineRounded";
import TimerOutlined from "@mui/icons-material/TimerOutlined";
import { sourceLink, sourceTypeLabel } from "../../../utils/insight";

// what kind of thing a source is, as an icon: the label already names it ("Sprint 14"), so the word would repeat
const ICONS = { TASK: CheckBoxOutlined, SUBTASK: CheckBoxOutlined, SPRINT: TimerOutlined, MILESTONE: FlagOutlined, USER: PersonOutlineRounded, MEMBER: PersonOutlineRounded };

// an answer's sources as small pills under it (an icon for the kind, then its name): a link where the backend gave a
// safe one (sourceLink), else the name alone. `onOpen` runs when one is followed (the floating panel closes)
const SourceChips = ({ sources, onOpen }) => (
  <Box component="ul" aria-label="Sources" sx={{ m: 0, p: 0, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
    {sources.map((source) => {
      const to = sourceLink(source);
      const Icon = ICONS[source.type] ?? DescriptionOutlined;
      return (
        <Box component="li" key={`${source.type}:${source.id}:${source.link}`} sx={{ listStyle: "none", minWidth: 0, maxWidth: "100%" }}>
          <Chip
            size="small"
            variant="outlined"
            icon={<Icon aria-hidden />}
            label={source.label}
            aria-label={`${sourceTypeLabel(source.type)}: ${source.label}`}
            title={`${sourceTypeLabel(source.type)}: ${source.label}`}
            {...(to ? { component: RouterLink, to, clickable: true, onClick: onOpen } : {})}
            sx={{
              maxWidth: "100%",
              "& .MuiChip-icon": { fontSize: 15, color: "text.secondary" },
              "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" },
            }}
          />
        </Box>
      );
    })}
  </Box>
);

export default SourceChips;
