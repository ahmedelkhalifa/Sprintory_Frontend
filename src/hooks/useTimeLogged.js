import { useEffect, useRef } from "react";
import { TIME_LOGGED } from "../api/timeEntriesApi";

// runs `onChange` when time is logged, changed or deleted on task `taskId` or on one of its subtasks (TIME_LOGGED,
// fired by timeEntriesApi), wherever that happened: the window, the drawer or a backlog row. Always calls the latest
// `onChange`.
export const useTimeLogged = (taskId, onChange) => {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const handle = (event) => {
      const { taskId: changedId, parentTaskId } = event.detail ?? {};
      if (changedId === taskId || parentTaskId === taskId) latest.current();
    };
    window.addEventListener(TIME_LOGGED, handle);
    return () => window.removeEventListener(TIME_LOGGED, handle);
  }, [taskId]);
};

// runs `onChange` when time changes on ANY task (a report over many tasks, like the Time page). Always calls the latest
// `onChange`.
export const useAnyTimeLogged = (onChange) => {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const handle = () => latest.current();
    window.addEventListener(TIME_LOGGED, handle);
    return () => window.removeEventListener(TIME_LOGGED, handle);
  }, []);
};
