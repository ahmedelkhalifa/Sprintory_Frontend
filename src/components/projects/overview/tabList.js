import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import ViewListOutlinedIcon from "@mui/icons-material/ViewListOutlined";
import ViewColumnOutlinedIcon from "@mui/icons-material/ViewColumnOutlined";
import ViewTimelineOutlinedIcon from "@mui/icons-material/ViewTimelineOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
// the outlined chart, so it has the same stroke as the other tab icons (BarChart is solid bars)
import InsertChartOutlinedIcon from "@mui/icons-material/InsertChartOutlined";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";

// The project page's tabs. `scrumOnly` tabs don't exist in Kanban projects (no backlog, no sprints).
// Each id is also the tab's url segment (projectTabPath); their routes are in App.jsx.
const TABS = [
  // also the project charter (PMP-117), for members only
  { id: "overview", label: "Overview", Icon: HomeOutlinedIcon },
  // members only (Viewers included): a workspace admin outside the project can't open its chat
  { id: "chat", label: "Chat", Icon: ChatBubbleOutlineIcon, membersOnly: true },
  { id: "backlog", label: "Backlog", Icon: ViewListOutlinedIcon, scrumOnly: true },
  { id: "board", label: "Board", Icon: ViewColumnOutlinedIcon },
  // the Gantt chart (PMP-48), Scrum and Kanban; members only, like the chat (the schedule answers anyone else 404)
  { id: "timeline", label: "Timeline", Icon: ViewTimelineOutlinedIcon, membersOnly: true },
  { id: "sprints", label: "Sprints", Icon: TimerOutlinedIcon, scrumOnly: true },
  // Scrum: burndown, velocity and time; Kanban has the Time report only (PMP-50), see reportsFor
  { id: "reports", label: "Reports", Icon: InsertChartOutlinedIcon },
  // project files (R25), members only: a workspace admin outside the project gets 403
  { id: "files", label: "Files", Icon: FolderOpenOutlinedIcon, membersOnly: true },
  // also the members ("People and access"), at settings/people
  { id: "settings", label: "Settings", Icon: SettingsOutlinedIcon },
];

// the tabs a project of this template has; `member` = the caller is in the project
export const tabsFor = (template, member = true) =>
  TABS.filter((tab) => (!tab.scrumOnly || template === "SCRUM") && (!tab.membersOnly || member));

export const tabLabel = (id) => TABS.find((tab) => tab.id === id)?.label ?? id;
