import { Temporal } from "@js-temporal/polyfill";

export const START_MONTH = "2026-09";
export type Location = { id?: number; begin_at: string; end_at: string | null };
export type MonthTotal = { month: string; minutes: number; milliseconds: number };
export type Logtime = {
  months: MonthTotal[];
  timeZone: string;
  asOf: string;
  hasActiveSession: boolean;
};

export function startOfTracking(timeZone: string): number {
  return Temporal.PlainDate.from(`${START_MONTH}-01`)
    .toZonedDateTime(timeZone).epochMilliseconds;
}

export function calculateLogtime(
  locations: Location[],
  { timeZone, now }: { timeZone: string; now: Date },
): Logtime {
  const start = startOfTracking(timeZone);
  const end = now.getTime();
  if (!Number.isFinite(end)) throw new Error("Invalid snapshot time");

  const intervals: [number, number][] = [];
  let hasActiveSession = false;
  for (const location of locations) {
    // Temporal requires an offset: an ambiguous timestamp must never silently
    // be interpreted in the Vercel server's timezone.
    const from = Temporal.Instant.from(location.begin_at).epochMilliseconds;
    const until = location.end_at === null ? end : Temporal.Instant.from(location.end_at).epochMilliseconds;
    if (location.end_at !== null && until < from) throw new Error("Invalid location interval");
    if (location.end_at === null && from <= end) hasActiveSession = true;
    const clipped: [number, number] = [Math.max(from, start), Math.min(until, end)];
    if (clipped[1] > clipped[0]) intervals.push(clipped);
  }

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const interval of intervals) {
    const previous = merged.at(-1);
    if (previous && interval[0] <= previous[1]) previous[1] = Math.max(previous[1], interval[1]);
    else merged.push([...interval]);
  }

  const months: MonthTotal[] = [];
  let month = Temporal.Instant.fromEpochMilliseconds(start).toZonedDateTimeISO(timeZone);
  // <= intentionally includes a new month with zero minutes at exactly midnight.
  while (month.epochMilliseconds <= end) {
    const nextMonth = month.add({ months: 1 });
    const monthEnd = Math.min(nextMonth.epochMilliseconds, end);
    let milliseconds = 0;
    for (const [from, until] of merged) {
      milliseconds += Math.max(0, Math.min(until, monthEnd) - Math.max(from, month.epochMilliseconds));
    }
    months.push({
      month: `${month.year}-${String(month.month).padStart(2, "0")}`,
      milliseconds,
      minutes: Math.floor(milliseconds / 60_000),
    });
    month = nextMonth;
  }
  return { months, timeZone, asOf: now.toISOString(), hasActiveSession };
}
