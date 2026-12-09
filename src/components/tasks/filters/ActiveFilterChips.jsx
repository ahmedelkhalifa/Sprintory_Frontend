import { Box, Chip } from "@mui/material";
import { filterGroupLabel } from "../../../utils/taskFilters";

const CHIP_SX = {
  height: 28,
  maxWidth: "100%",
  bgcolor: "navActive.background",
  color: "navActive.text",
  fontWeight: 500,
  "& .MuiChip-deleteIcon": { color: "navActive.text", opacity: 0.6, "&:hover": { opacity: 1, color: "navActive.text" } },
};

// The filters picked in the Filter window (plus URL-linked sprintId), as chips under the bar ("Type: Bug ✕"); ✕ clears that one filter
const ActiveFilterChips = ({ filters, groups, onRemove }) => {
  const picked = groups.filter((group) => filterGroupLabel(group, filters));
  const hasSprint = filters.sprintId != null && filters.sprintId !== "";
  if (picked.length === 0 && !hasSprint) return null;

  return (
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {hasSprint && (
            <Chip
                key="sprintId"
                size="small"
                label={
                  <>
                    Sprint:{" "}
                    <Box component="strong" sx={{ fontWeight: 700 }}>
                      #{filters.sprintId}
                    </Box>
                  </>
                }
                onDelete={() => onRemove("sprintId")}
                sx={CHIP_SX}
            />
        )}
        {picked.map((group) => (
            <Chip
                key={group.id}
                size="small"
                label={
                  <>
                    {group.name}:{" "}
                    <Box component="strong" sx={{ fontWeight: 700 }}>
                      {filterGroupLabel(group, filters)}
                    </Box>
                  </>
                }
                onDelete={() => onRemove(group.id)}
                sx={CHIP_SX}
            />
        ))}
      </Box>
  );
};

export default ActiveFilterChips;