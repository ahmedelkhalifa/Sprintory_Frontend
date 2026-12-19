// Pure helpers for the workspace's Assistant settings (dev-docs/ai.md)

const NUMBER = new Intl.NumberFormat("en-US");

// 152340 -> "152,340"
export const formatTokens = (tokens) => NUMBER.format(Number(tokens) || 0);

// "2026-12" -> "December 2026" (the server's month is UTC)
export const monthLabel = (month) => {
  const match = /^(\d{4})-(\d{2})$/.exec(String(month ?? ""));
  if (!match) return "";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
};

// whole percent used; not capped, since an answer that started under the limit may end above it
export const usedPercent = (used, limit) => (limit > 0 ? Math.floor((Number(used) / limit) * 100) : 0);

// the bar fills to 100 at most
export const barValue = (used, limit) => Math.min(100, Math.max(0, usedPercent(used, limit)));

// the bar's color: amber from 80%, red once the limit is reached
export const usageTone = (used, limit) => {
  const percent = usedPercent(used, limit);
  if (percent >= 100) return "error";
  if (percent >= 80) return "warning";
  return "primary";
};

// the limit field's text for the saved value: empty means "the maximum"
export const limitFieldText = (settings) =>
  settings?.monthlyTokenLimit == null ? "" : String(settings.monthlyTokenLimit);

// checks the typed limit before sending: { value, error }. Empty is the maximum (null); otherwise a positive whole
// number not above the maximum. The backend checks again and answers the same sentence
export const parseLimit = (text, maximum) => {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return { value: null, error: "" };
  if (!/^[1-9]\d*$/.test(trimmed)) return { value: null, error: "Enter a whole number of tokens, or leave it empty." };
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > maximum) {
    return { value: null, error: `The limit cannot be above ${maximum} tokens.` };
  }
  return { value, error: "" };
};

// the PUT body: both fields are always sent, so one change never resets the other
export const settingsRequest = (enabled, monthlyTokenLimit) => ({
  enabled: Boolean(enabled),
  monthlyTokenLimit: monthlyTokenLimit ?? null,
});

// does the typed limit differ from the saved one? (an empty field is the maximum)
export const limitChanged = (text, settings) => String(text ?? "").trim() !== limitFieldText(settings);

// what the section warns about, most serious first: [{ key, severity, text }]
export const assistantNotices = (settings) => {
  if (!settings) return [];
  const notices = [];
  if (!settings.available) {
    notices.push({ key: "unavailable", severity: "info", text: "Not configured on the server." });
  }
  if (settings.serverLimitReached) {
    notices.push({
      key: "server",
      severity: "warning",
      text: "Server limit reached. The assistant is refused for every workspace until next month.",
    });
  } else if (settings.effectiveLimit > 0 && settings.usedTokens >= settings.effectiveLimit) {
    notices.push({
      key: "workspace",
      severity: "warning",
      text: "This workspace's monthly limit is used up. The assistant answers again next month, or when the limit is raised.",
    });
  }
  return notices;
};
