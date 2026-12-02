import { useState } from "react";
import { Autocomplete, Box, InputAdornment, TextField, Tooltip, Typography } from "@mui/material";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import { listMilestones, setTaskMilestone } from "../../api/milestonesApi";
import { errorMessage } from "../../utils/apiError";
import { useAsync } from "../../hooks/useAsync";
import { useSubmit } from "../../hooks/useSubmit";
import { PERMISSIONS } from "../../constants/projects";
import { MILESTONE_ERROR_MESSAGES } from "../../constants/tasks";
import { can } from "../../utils/project";
import { formatDate } from "../../utils/format";

// `withFlag` (a task's Details): a flag inside the box, and the box as tall as the story points field next to it
// (FormField's padding)
const fieldSx = {
    "& .MuiOutlinedInput-root": { py: 0, pl: 1.75, bgcolor: "background.paper" },
    "& .MuiOutlinedInput-root .MuiAutocomplete-input": { py: 1.25, pl: 0.5 },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "divider" },
};

const TaskMilestoneField = ({ id = "task-milestone", project, task, writable = true, onUpdated, withFlag = false }) => {
    const isSubtask = task.parentTaskId != null;
    const canLink = writable && !isSubtask && can(project, PERMISSIONS.MILESTONE_LINK);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(task.milestone ?? null);
    const [prevTaskId, setPrevTaskId] = useState(task.id);
    const submit = useSubmit(MILESTONE_ERROR_MESSAGES);

    if (task.id !== prevTaskId) {
        setPrevTaskId(task.id);
        setSelected(task.milestone ?? null);
    }

    const milestonesState = useAsync((signal) => listMilestones(project.id, signal), [project.id], {
        enabled: canLink,
    });

    const options = milestonesState.data?.milestones ?? [];
    const allOptions =
        selected && !options.some((m) => m.id === selected.id) ? [selected, ...options] : options;

    const handleChange = async (_, next) => {
        const milestoneId = next?.id ?? null;
        setError("");
        const { ok, error: err, result } = await submit.run(() => setTaskMilestone(task.id, milestoneId));
        if (ok) {
            const updatedMilestone =
                result?.milestone ?? (next ? { id: next.id, name: next.name, targetDate: next.targetDate } : null);
            setSelected(updatedMilestone);
            onUpdated?.({ ...task, milestone: updatedMilestone });
        } else if (err) {
            setError(errorMessage(err, "Couldn't update milestone.", MILESTONE_ERROR_MESSAGES));
        }
    };

    const tooltipText = selected?.targetDate ? `Target date: ${formatDate(selected.targetDate)}` : "";

    return (
        <Tooltip title={tooltipText} placement="left">
            <div>
                <Autocomplete
                    id={id}
                    size={withFlag ? undefined : "small"}
                    sx={withFlag ? fieldSx : undefined}
                    options={allOptions}
                    value={selected}
                    disabled={!canLink || submit.submitting}
                    loading={milestonesState.loading}
                    getOptionLabel={(option) => option.name ?? ""}
                    isOptionEqualToValue={(option, val) => option.id === val.id}
                    onChange={handleChange}
                    noOptionsText="No milestones found"
                    renderOption={(props, option) => {
                        const { key, ...rest } = props;
                        return (
                            <Box component="li" key={key} {...rest} sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                                <Typography variant="body2" noWrap>
                                    {option.name}
                                </Typography>
                                {option.targetDate && (
                                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                                        {formatDate(option.targetDate)}
                                    </Typography>
                                )}
                            </Box>
                        );
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            slotProps={
                                withFlag
                                    ? {
                                          ...params.slotProps,
                                          input: {
                                              ...params.slotProps?.input,
                                              startAdornment: (
                                                  <InputAdornment position="start" sx={{ mr: 0.5, color: "text.secondary" }}>
                                                      <FlagOutlinedIcon fontSize="small" />
                                                  </InputAdornment>
                                              ),
                                          },
                                      }
                                    : params.slotProps
                            }
                            placeholder={canLink ? "No milestone" : "None"}
                            error={Boolean(error)}
                            helperText={error || (isSubtask ? "Inherited from parent task" : "")}
                        />
                    )}
                />
            </div>
        </Tooltip>
    );
};

export default TaskMilestoneField;