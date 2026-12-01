import { useState } from "react";

const STORAGE_KEY = "taskPanelView";
export const TASK_PANEL_VIEWS = ["center", "sidebar"];

const storedView = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return TASK_PANEL_VIEWS.includes(saved) ? saved : "center";
  } catch {
    return "center"; // storage blocked: the default each time
  }
};

// How the Board opens a task: "center" (the default, Jira's window) or "sidebar", remembered in this browser.
export const useTaskPanelView = () => {
  const [view, setView] = useState(storedView);
  const change = (next) => {
    setView(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage blocked: kept for this visit only
    }
  };
  return [view, change];
};
