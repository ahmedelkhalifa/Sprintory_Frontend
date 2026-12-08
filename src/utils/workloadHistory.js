// Workload history report helpers (R22, PMP-55, backend reports-docs.md §6). Pure, so they can be unit tested.
import { addDays } from "./timeReport.js";
import { rangeDays, workloadDay } from "./workload.js";

export const WORKLOAD_HISTORY_MAX_WEEKS = 26;
export const WORKLOAD_HISTORY_DEFAULT_WEEKS = 8;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const WORKLOAD_HISTORY_ERROR_MESSAGES = {
    ACCESS_DENIED: "Viewers don't see workload history in this project.",
    RESOURCE_NOT_FOUND: "Workload history is for the project's members only.",
    BAD_REQUEST: null,
};

const asUtcDate = (iso) => new Date(`${iso}T00:00:00Z`);

// Snaps any ISO date back to its Monday (weeks run Monday to Sunday, §3.9 & §6.1)
export const mondayOfWeek = (iso) => {
    const day = asUtcDate(iso).getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
    return addDays(iso, day === 0 ? -6 : 1 - day);
};

// Snaps any ISO date forward to its Sunday
export const sundayOfWeek = (iso) => addDays(mondayOfWeek(iso), 6);

// Validates { from, to } for Workload history (reports-docs.md §6.1, AC 27):
// - both or neither
// - from <= to
// - after snapping ends to Monday and Sunday, at most 26 weeks
// - future weeks (after the current week containing `today`) cannot be chosen
export const validateWorkloadHistoryRange = ({ from, to }, today) => {
    const hasFrom = Boolean(from);
    const hasTo = Boolean(to);
    if (!hasFrom && !hasTo) return "";
    if (hasFrom !== hasTo) return "Provide both from and to, or neither.";
    if (!ISO_DAY.test(from) || !ISO_DAY.test(to)) return "Enter valid dates.";
    if (from > to) return "'from' must not be after 'to'.";

    const snappedFrom = mondayOfWeek(from);
    const snappedTo = sundayOfWeek(to);

    if (today && ISO_DAY.test(today)) {
        const currentWeekSunday = sundayOfWeek(today);
        if (snappedTo > currentWeekSunday) {
            return "Future weeks cannot be chosen.";
        }
    }

    const weeks = Math.round(rangeDays({ from: snappedFrom, to: snappedTo }) / 7);
    if (weeks > WORKLOAD_HISTORY_MAX_WEEKS) {
        return `The range cannot exceed ${WORKLOAD_HISTORY_MAX_WEEKS} weeks.`;
    }
    return "";
};

export const workloadHistoryParams = ({ from, to } = {}) => ({
    ...(from && to && { from, to }),
});

// Preset range ending on the last complete week before `today` (or `today` if missing)
export const presetWorkloadHistoryRange = (weeksCount, today) => {
    if (!today || !ISO_DAY.test(today)) return null;
    const currentMonday = mondayOfWeek(today);
    const lastCompleteSunday = addDays(currentMonday, -1);
    const from = addDays(currentMonday, -7 * weeksCount);
    return { from, to: lastCompleteSunday };
};

// Team line above the table when scope === "ALL" (reports-docs.md §9.3)
export const overallocatedTeamText = (count) => {
    if (count == null) return "";
    if (count === 0) return "No one was overallocated in at least one week.";
    return `${count} ${count === 1 ? "person was" : "people were"} overallocated in at least one week.`;
};

// Formats a person's highest week summary: "110% (12 Oct – 18 Oct)" or "0%"
export const formatHighestWeek = (highest) => {
    if (!highest || !highest.total) return "0%";
    const period =
        highest.start && highest.end
            ? ` (${workloadDay(highest.start)} – ${workloadDay(highest.end)})`
            : "";
    return `${highest.total}%${period}`;
};