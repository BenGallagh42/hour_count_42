// Extra hours count toward later months from this month on; earlier months never carry.
export const CARRY_OVER_START = "2026-10";

// All durations are whole minutes, as shown in the monthly breakdown.
export type MonthRequirement = {
  month: string;
  logged: number;
  required: number;
  carriedIn: number;
  counted: number;
  missing: number;
  carriedOut: number;
  status: "met" | "short" | "inProgress";
};

/** Months must be contiguous and oldest first. A short month resets the carry; it never creates a debt. */
export function applyRequirements(
  months: { month: string; minutes: number }[],
  requiredFor: (month: string) => number,
  currentMonth: string,
): MonthRequirement[] {
  let carry = 0;
  return months.map(({ month, minutes }) => {
    const carries = month >= CARRY_OVER_START;
    const required = requiredFor(month);
    const carriedIn = carries ? carry : 0;
    const counted = minutes + carriedIn;
    const missing = Math.max(0, required - counted);
    const carriedOut = carries ? Math.max(0, counted - required) : 0;
    carry = carriedOut;
    const status = missing === 0 ? "met" : month === currentMonth ? "inProgress" : "short";
    return { month, logged: minutes, required, carriedIn, counted, missing, carriedOut, status };
  });
}
