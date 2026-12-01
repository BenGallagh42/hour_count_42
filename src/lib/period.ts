export const START_MONTH = "2026-09";
export const MIN_MONTH = "1970-01";

export function preferredTimeZone(): string {
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  try {
    const zone = localStorage.getItem("logtime42_timezone") || detected;
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone;
  } catch { return detected; }
}

export function currentMonth(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit" }).formatToParts(now);
  return `${parts.find(part => part.type === "year")!.value}-${parts.find(part => part.type === "month")!.value}`;
}

export function isValidStartMonth(value: string, maximum = "9999-12"): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value >= MIN_MONTH && value <= maximum;
}
