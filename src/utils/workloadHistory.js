// Workload history report helpers (R22, PMP-55, backend reports-docs.md §6). Pure, so they can be unit tested.
import { addDays } from "./timeReport.js";
import { rangeDays, workloadDay } from "./workload.js";

export const WORKLOAD_HISTORY_MAX_WEEKS = 26;
export const WORKLOAD_HISTORY_DEFAULT_WEEKS = 8;
// the lengths offered, the default first
export const WORKLOAD_HISTORY_PRESETS = [WORKLOAD_HISTORY_DEFAULT_WEEKS, 12, 26];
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
    if (from > to) return "The first date is after the last one.";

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

// which of the lengths the url's dates are: the default without dates, null for dates of one's own
export const workloadHistoryPreset = ({ from, to } = {}, today) => {
    if (!from && !to) return WORKLOAD_HISTORY_DEFAULT_WEEKS;
    const matches = (weeks) => {
        const range = presetWorkloadHistoryRange(weeks, today);
        return range?.from === from && range?.to === to;
    };
    return WORKLOAD_HISTORY_PRESETS.find(matches) ?? null;
};

// the report in the Workload page's shape, so its table draws it: a person's weeks are its buckets
export const historyTable = (report) => ({
    scope: report.scope,
    today: report.today,
    granularity: "week",
    people: (report.people ?? []).map((person) => ({
        ...person,
        former: person.currentMember === false,
        buckets: person.weeks ?? [],
    })),
});

const weeksOver = (count) => `${count} ${count === 1 ? "week" : "weeks"} over`;

// under a person's name: "16% average · 1 week over"; "" for someone who never had an allocation here
export const historyPersonText = ({ averageWeekly, overallocatedWeeks, highest }) => {
    if (!highest?.total) return "";
    return [`${averageWeekly}% average`, overallocatedWeeks > 0 && weeksOver(overallocatedWeeks)].filter(Boolean).join(" · ");
};

// on hover: "Highest week: 130% (7 Dec – 13 Dec)"; "" without any
export const highestWeekText = ({ highest }) => {
    if (!highest?.total) return "";
    const period = highest.start && highest.end ? ` (${workloadDay(highest.start)} – ${workloadDay(highest.end)})` : "";
    return `Highest week: ${highest.total}%${period}`;
};

// the line above the table, { value, text, detail, over }: how many people went over 100% (scope ALL), or the caller's
// own average with the rest in `detail` (OWN). Every number is the backend's
export const historyHeadline = ({ scope, overallocatedPeople, people = [] }) => {
    if (scope !== "OWN" && overallocatedPeople != null) {
        if (overallocatedPeople === 0) return { value: "", text: "No one went over 100% in these weeks", detail: "", over: false };
        const who = overallocatedPeople === 1 ? "person" : "people";
        return { value: String(overallocatedPeople), text: `${who} over 100% in at least one week`, detail: "", over: true };
    }
    const me = people[0];
    return {
        value: `${me?.averageWeekly ?? 0}%`,
        text: "of full time on average",
        detail: me ? [me.overallocatedWeeks > 0 && `${weeksOver(me.overallocatedWeeks)} 100%`, highestWeekText(me)].filter(Boolean).join(" · ") : "",
        over: false,
    };
};
