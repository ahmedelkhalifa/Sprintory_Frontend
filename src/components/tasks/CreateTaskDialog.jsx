import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormLabel,
  Stack,
  Typography,
} from "@mui/material";
import RichTextEditor from "../editor/RichTextEditor";
import FormField from "../forms/FormField";
import AssigneePicker from "./AssigneePicker";
import TaskValueSelect from "./TaskValueSelect";
import { createTask } from "../../api/tasksApi";
import { useSubmit } from "../../hooks/useSubmit";
import { TASK_ERROR_MESSAGES, TASK_PRIORITIES, TASK_TYPES } from "../../constants/tasks";
import { isRichTextError, richTextValue } from "../../utils/richText";
import { TASK_TITLE_MAX, validateTask } from "../../utils/validation";

const INITIAL_VALUES = {
  title: "",
  type: TASK_TYPES.STORY.value,
  priority: TASK_PRIORITIES.MEDIUM.value,
  estimate: "",
  assignees: [],
  startDate: "",
  dueDate: "",
  description: "",
};

// the backend takes years 0001–9999; without a max some browsers let the year run to six digits
const DATE_INPUT = { htmlInput: { min: "0001-01-01", max: "9999-12-31" } };

// only what was filled in; the backend defaults the rest (and puts the task in the first column, last in the backlog).
// The dates go only as a pair (validateTask has checked that)
const createBody = (values) => ({
  title: values.title.trim(),
  type: values.type,
  priority: values.priority,
  ...(values.estimate !== "" && { estimate: Number(values.estimate) }),
  assigneeIds: values.assignees.map((member) => member.userId),
  ...(values.startDate && values.dueDate && { startDate: values.startDate, dueDate: values.dueDate }),
  ...(values.description.trim() && { description: values.description.trim() }),
});

// "Create task" window from the project header's Create task button (EDIT_TASKS): title, type, priority, estimate,
// assignee, optional start and due dates for the Timeline (both or neither) and description (rich text with
// @mentions; `description` holds richTextValue's string). Labels and the status are set later in the task's drawer.
// `onCreated(task)` gets the TaskResponse. `initialValues` start the form (the assistant's "Open in form", PMP-200); the
// first render only, so later changes of it are ignored.
const CreateTaskDialog = ({ open = true, project, initialValues, onClose, onCreated }) => {
  const [values, setValues] = useState({ ...INITIAL_VALUES, ...initialValues });
  const [errors, setErrors] = useState({});
  const submit = useSubmit(TASK_ERROR_MESSAGES);

  const set = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateTask(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const { ok, result, error } = await submit.run(() => createTask(project.id, createBody(values)));
    if (ok) {
      onCreated(result);
      return;
    }
    const data = error.response?.data;
    if (data?.code === "VALIDATION_ERROR" && data.fieldErrors) {
      setErrors(data.fieldErrors);
      submit.clearError();
    } else if (isRichTextError(error)) {
      // a refused description or mention goes under the description, which keeps its text
      setErrors({ description: data.message });
      submit.clearError();
    }
  };

  const field = (name) => ({
    id: `new-task-${name}`,
    value: values[name],
    onChange: (e) => set(name, e.target.value),
    error: Boolean(errors[name]),
    helperText: errors[name],
  });

  // the dates are one pair: changing either clears both their errors
  const dateField = (name) => ({
    ...field(name),
    type: "date",
    slotProps: DATE_INPUT,
    onChange: (e) => {
      setValues((prev) => ({ ...prev, [name]: e.target.value }));
      if (errors.startDate || errors.dueDate) setErrors((prev) => ({ ...prev, startDate: "", dueDate: "" }));
    },
  });

  return (
    <Dialog open={open} onClose={submit.submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontWeight: 700 }}>Create task</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            <FormField
              {...field("title")}
              label="Title"
              placeholder="What needs to be done?"
              autoFocus
              slotProps={{ htmlInput: { maxLength: TASK_TITLE_MAX } }}
            />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, gap: 2 }}>
              <TaskValueSelect {...field("type")} label="Type" values={TASK_TYPES} />
              <TaskValueSelect {...field("priority")} label="Priority" values={TASK_PRIORITIES} />
              <FormField
                {...field("estimate")}
                label="Estimate"
                type="number"
                placeholder="None"
                slotProps={{ htmlInput: { min: 0, step: 1 } }}
              />
            </Box>
            <AssigneePicker
              id="new-task-assignee"
              projectId={project.id}
              multiple
              value={values.assignees}
              onChange={(members) => set("assignees", members)}
            />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
              <FormField {...dateField("startDate")} label="Start date" />
              <FormField {...dateField("dueDate")} label="Due date" />
            </Box>
            <Box>
              <FormLabel sx={{ display: "block", mb: 0.5, fontSize: 14, fontWeight: 500, color: "text.primary" }}>
                Description
              </FormLabel>
              <RichTextEditor
                value={initialValues?.description}
                onChange={(doc) => set("description", richTextValue(doc))}
                projectId={project.id}
                placeholder="Add more detail... Type @ to mention someone"
                error={Boolean(errors.description)}
                ariaLabel="Description"
              />
              {errors.description && (
                <Typography variant="caption" color="error" sx={{ display: "block", mt: 0.5, mx: 1.75 }}>
                  {errors.description}
                </Typography>
              )}
            </Box>
            {submit.error && <Alert severity="error">{submit.error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={submit.submitting} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={submit.submitting}>
            Create task
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default CreateTaskDialog;
