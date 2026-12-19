import { createContext, useContext } from "react";

export const TaskRiskContext = createContext(null);

// { openWhy(taskId) } from the nearest TaskRiskProvider, null outside one (the marker then only shows, no Why?)
export const useTaskRisk = () => useContext(TaskRiskContext);
