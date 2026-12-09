// Report exports (PMP-56 / frontend PMP-181): pure helpers for the Export button. The backend builds the file (PDF, or
// CSV / a ZIP of CSVs) from the same report data and role rules as the screen; the frontend only sends the report's
// current filters, saves what comes back, and words the refusals.

export const EXPORT_FORMATS = {
  pdf: { value: "pdf", label: "PDF", description: "For reading and printing, with charts" },
  csv: { value: "csv", label: "CSV", description: "Raw numbers for Excel or Google Sheets" },
};

// the six reports as the export endpoint names them (`/projects/{id}/reports/{report}/export`); the Sprint report
// has its own route under the sprint
export const EXPORT_REPORTS = ["progress", "sprint", "burndown", "velocity", "time", "workload-history"];

// the story's texts for the two limits (§ Limits and errors); everything else shows the backend's message
export const EXPORT_TOO_LARGE = "This export is too large. Narrow the date range or filters and try again.";
export const EXPORT_RATE_LIMITED = "Too many exports, try again in a minute.";
export const EXPORT_FAILED = "Couldn't export the report. Please try again.";
const BY_STATUS = {
  403: "You don't have access to this report.",
  404: "This project or sprint is no longer available.",
  413: EXPORT_TOO_LARGE,
  429: EXPORT_RATE_LIMITED,
};

// the words for a failed export: our texts for the limits, else the backend's message (read from a Blob by the
// client), else a general one. A failed export never saves a file
export const exportErrorMessage = (err) => {
  const status = err?.response?.status;
  if (status === 413 || status === 429) return BY_STATUS[status];
  const message = err?.response?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (!err?.response) return "Can't reach the server.";
  return BY_STATUS[status] ?? EXPORT_FAILED;
};

// the report's filters as query parameters: empty values are left out, so the backend uses its own defaults just as
// the screen's request does. `format` is added by the API call
export const exportParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );

// a list request's filters without its paging: an export has every matching row, not one page
export const withoutPaging = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([key]) => key !== "page" && key !== "size"));

// a file name stem with only letters, digits, hyphens and underscores (the story's rule)
export const safeFileStem = (stem) =>
  String(stem ?? "")
    .normalize("NFKD")
    // "Ü" becomes "U" plus a combining mark: the mark goes, the letter stays
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "") || "report";

// the name from `Content-Disposition` (RFC 6266): filename*=UTF-8''… wins over filename="…"; null when there is none
export const fileNameFromDisposition = (header) => {
  if (!header) return null;
  const extended = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (extended) {
    try {
      return decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // a broken encoding: fall back to the plain name
    }
  }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/.exec(header);
  const name = plain ? (plain[2] ?? plain[1]).trim() : "";
  return name || null;
};

// .pdf / .csv / .zip from the response's type (the backend decides CSV or ZIP for the CSV choice)
export const extensionFor = (contentType, format) => {
  const type = String(contentType ?? "").toLowerCase();
  if (type.includes("pdf")) return "pdf";
  if (type.includes("zip")) return "zip";
  if (type.includes("csv")) return "csv";
  return format;
};

// a name in the story's form when the header can't be read (e.g. not exposed to the browser):
// "PMP_progress_2026-12-03.pdf"; `today` is the user's own day
export const fallbackFileName = ({ projectKey, report, extension, today }) =>
  `${[safeFileStem(projectKey), safeFileStem(report), today].filter(Boolean).join("_")}.${extension}`;

// the name to save as: the server's (only its last path part, never a folder) or the fallback
export const exportFileName = ({ disposition, contentType, format, projectKey, report, today }) => {
  const extension = extensionFor(contentType, format);
  const fromServer = fileNameFromDisposition(disposition)?.split(/[\\/]/).pop();
  return fromServer || fallbackFileName({ projectKey, report, extension, today });
};

// a 200 that is JSON is an error the server wrapped as a file: never saved (no partial or wrong download)
export const isErrorBody = (contentType) => String(contentType ?? "").toLowerCase().includes("application/json");
