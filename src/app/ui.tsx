import type { CSSProperties } from "react";
import { intlLocales, messages, type Locale } from "@/lib/i18n";
import type { MonthTotal } from "@/lib/logtime";

export function Icon({ name, className = "" }: { name: "search" | "refresh" | "calendar" | "globe" | "arrow" | "logout" | "clock" | "info" | "chevron" | "back"; className?: string }) {
  const paths = {
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6.2 6.2A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.8 5.8" /></>,
    calendar: <><rect x="4" y="5" width="16" height="16" rx="3" /><path d="M8 3v4m8-4v4M4 11h16m-12 5h2m4 0h2" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    logout: <><path d="M9 4H5v16h4m1-8h11m-4-4 4 4-4 4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10v.01" /></>,
    chevron: <path d="m8 10 4 4 4-4" />,
    back: <path d="M19 12H5m5-5-5 5 5 5" />,
  };
  return <svg className={`icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function Duration({ minutes, large = false }: { minutes: number; large?: boolean }) {
  return <span className={`duration${large ? " total-duration" : ""}`}>
    <span className="duration-part">{Math.floor(minutes / 60)}<span className="duration-unit"> h </span></span>
    <span className="duration-part">{String(minutes % 60).padStart(2, "0")}<span className="duration-unit"> min</span></span>
  </span>;
}

export const monthLabel = (month: string, locale: Locale, short = false) => new Intl.DateTimeFormat(intlLocales[locale], {
  month: short ? "short" : "long", year: "numeric", timeZone: "UTC",
}).format(new Date(`${month}-01T12:00:00Z`));

/** A compact overview; the full, accessible values are in the adjacent table. */
export function MonthChart({ months, locale }: { months: MonthTotal[]; locale: Locale }) {
  const t = messages[locale];
  const visibleMonths = months.slice(-12);
  const maxHours = Math.max(1, ...visibleMonths.map(month => month.milliseconds / 3_600_000));
  const step = maxHours <= 4 ? 1 : maxHours <= 20 ? 5 : maxHours <= 100 ? 25 : maxHours <= 300 ? 50 : 100;
  const ceiling = Math.ceil(maxHours / step) * step;
  return <div className="month-chart">
    <div className="chart-heading"><h3>{t.overview}</h3><span>{months.length > 12 ? t.latestTwelve : t.hoursUnit}</span></div>
    <div className="chart-plot" data-dense={visibleMonths.length > 3} aria-hidden="true">
      <div className="chart-scale"><span>{ceiling} h</span><span>{ceiling / 2} h</span><span>0 h</span></div>
      <div className="chart-columns" style={{ "--column-count": Math.max(visibleMonths.length, 1) } as CSSProperties}>
        <div className="chart-guides"><i /><i /><i /></div>
        {visibleMonths.map((month, index) => <div className="chart-column" key={month.month}
          title={`${monthLabel(month.month, locale)}: ${Math.floor(month.minutes / 60)} h ${String(month.minutes % 60).padStart(2, "0")} min`}
          data-label={visibleMonths.length <= 6 || index % 3 === 0 || index === visibleMonths.length - 1}
          data-edge={index === 0 || index === visibleMonths.length - 1}>
          <div className="chart-bar-space"><span className="chart-bar" data-current={index === visibleMonths.length - 1}
            style={{ height: `${month.milliseconds / 3_600_000 / ceiling * 100}%` }}>
            {visibleMonths.length <= 3 && <span className="chart-value">≈ {new Intl.NumberFormat(intlLocales[locale], { maximumFractionDigits: 1 }).format(month.minutes / 60)}<small> h</small></span>}
          </span></div>
          <span className="chart-month">{new Intl.DateTimeFormat(intlLocales[locale], { month: "short", timeZone: "UTC" }).format(new Date(`${month.month}-01T12:00:00Z`))}</span>
          <span className="chart-year">{visibleMonths.length > 6 || index === 0 || month.month.endsWith("-01") ? month.month.slice(0, 4) : "\u00a0"}</span>
        </div>)}
      </div>
    </div>
  </div>;
}
