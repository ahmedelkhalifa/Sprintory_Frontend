import { useId, useRef, useState } from "react";
import { Box, Tab, Tabs } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import OverviewPanel from "../projects/overview/OverviewPanel";
import { CardAction } from "../projects/overview/OverviewSection";
import { CARD_PX } from "../projects/overview/cardLayout";
import CharterStakeholders from "./CharterStakeholders";
import CharterHistory from "./CharterHistory";

// a tab's label with its count in the muted color
const Label = ({ text, count }) => (
  <Box component="span">
    {text}
    {count !== undefined && (
      <Box component="span" sx={{ ml: 0.75, color: "text.secondary", fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
        {count}
      </Box>
    )}
  </Box>
);

// The charter's records at the bottom of the Overview: the stakeholder register and the charter history as two tabs
// of one panel, so the page has one box for them instead of two. History mounts (and loads) only when its tab is
// opened, and loads fresh each time.
const CharterRecords = ({ sx, project, workspace, charter, goals, editable, onStakeholdersChanged, onNotice, historyVersion }) => {
  const [tab, setTab] = useState("stakeholders");
  const id = useId();
  const register = useRef(null); // the stakeholder register, so the tab bar's Add can open its window
  const stakeholders = charter.stakeholders ?? [];

  return (
    <OverviewPanel sx={sx}>
      {/* the tabs, and the open tab's action on the right of the same bar (no extra header row above the table) */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, px: CARD_PX, borderBottom: 1, borderColor: "divider" }}>
        <Tabs
          value={tab}
          onChange={(_, next) => setTab(next)}
          aria-label="Charter records"
          sx={{ flex: 1, minWidth: 0, minHeight: 48, "& .MuiTabs-indicator": { height: 2 } }}
        >
          {/* the labels start on the card's edge, so the underline sits under the text */}
          <Tab
            value="stakeholders"
            id={`${id}-stakeholders-tab`}
            aria-controls={`${id}-stakeholders`}
            label={<Label text="Stakeholders" count={stakeholders.length} />}
            sx={{ minHeight: 48, minWidth: 0, px: 0, mr: 3, fontWeight: 600 }}
          />
          <Tab
            value="history"
            id={`${id}-history-tab`}
            aria-controls={`${id}-history`}
            label={<Label text="History" />}
            sx={{ minHeight: 48, minWidth: 0, px: 0, fontWeight: 600 }}
          />
        </Tabs>
        {tab === "stakeholders" && editable && (
          <CardAction startIcon={<AddRoundedIcon />} onClick={() => register.current?.add()} aria-label="Add stakeholder" sx={{ flexShrink: 0 }}>
            Add
            {/* phones: just "Add", so it fits beside the tabs */}
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              &nbsp;stakeholder
            </Box>
          </CardAction>
        )}
      </Box>

      <Box role="tabpanel" id={`${id}-${tab}`} aria-labelledby={`${id}-${tab}-tab`}>
        {tab === "stakeholders" ? (
          <CharterStakeholders
            ref={register}
            titled={false}
            project={project}
            workspace={workspace}
            stakeholders={stakeholders}
            editable={editable}
            onChanged={onStakeholdersChanged}
            onNotice={onNotice}
          />
        ) : (
          <CharterHistory titled={false} project={project} goals={goals} version={historyVersion} />
        )}
      </Box>
    </OverviewPanel>
  );
};

export default CharterRecords;
