// Sizes of the Timeline chart (PMP-48), shared by its parts.

// one task per row; its bar keeps BAR_INSET pixels above and below
export const ROW_HEIGHT = 40;
export const BAR_INSET = 7;
// the date header: months (or years) over days, weeks or months
export const AXIS_HEIGHT = 56;
// under it, the milestones' diamonds and names (only when the project has milestones)
export const MILESTONE_LANE = 28;
// the task list on the left, sticky while the chart scrolls sideways
export const LIST_WIDTH = 320;
export const LIST_WIDTH_PHONE = 150;

// a row in a toolbar list (ToolbarList): text (and a button) inset like a menu's rows
export const TOOLBAR_ROW_SX = { display: "flex", alignItems: "center", gap: 1.5, mx: 0.5, px: 1.5, py: 0.75, minHeight: 36, borderRadius: 1 };

// a task or milestone opens in a new browser tab, so the chart stays where it was; it reloads when you come back
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" };

// the zoom someone picked last, kept in localStorage
export const ZOOM_STORAGE_KEY = "timelineZoom";
