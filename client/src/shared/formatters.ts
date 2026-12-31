type Amount = number | string | null | undefined;

export const formatMoney = (
  amount: Amount,
  currency: string | null = "USD",
) => {
  if (amount === null || amount === undefined || amount === "") return "";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${currency || "USD"} ${Number(amount).toLocaleString()}`;
  }
};

export const formatSalaryRange = (
  min: Amount,
  max: Amount,
  currency: string | null = "USD",
  period: string | null = "YEARLY",
) => {
  const low =
    min === null || min === undefined || min === ""
      ? ""
      : formatMoney(min, currency);
  const high =
    max === null || max === undefined || max === ""
      ? ""
      : formatMoney(max, currency);
  if (!low && !high) return "—";
  const range =
    low && high ? `${low} to ${high}` : low ? `from ${low}` : `up to ${high}`;
  return `${range} / ${period === "HOURLY" ? "hr" : "yr"}`;
};

export const formatDate = (
  value: string | null | undefined,
  options: Intl.DateTimeFormatOptions = {},
) => {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat(undefined, options).format(
    new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );
};

export const formatInstant = (
  value: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {},
) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
        ...options,
      }).format(date);
};

export const timeAgo = (
  value: string | null | undefined,
  now: number | Date = Date.now(),
) => {
  if (!value) return "—";
  const date = new Date(
    /[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`,
  );
  if (Number.isNaN(date.getTime())) return "—";
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const seconds = Math.round((date.getTime() - nowMs) / 1000);
  if (Math.abs(seconds) < 60) return "just now";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) || [
    "second" as const,
    1,
  ];
  return new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(
    Math.round(seconds / size),
    unit,
  );
};

/** A form as the server takes it: text is trimmed, and empty text is null. */
export const toApiBody = <T extends object>(form: T) =>
  Object.fromEntries(
    Object.entries(form).map(([key, value]) => [
      key,
      typeof value === "string" ? value.trim() || null : value,
    ]),
  ) as { [K in keyof T]: T[K] extends string ? string | null : T[K] };

export const localDateTimeValue = (
  instant: string | number | Date | null | undefined,
) => {
  if (!instant) return "";
  const date = new Date(instant);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const dateTimeValueToInstant = (value: string | null | undefined) =>
  value ? new Date(value).toISOString() : null;
