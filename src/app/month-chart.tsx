"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { intlLocales, messages, type Locale } from "@/lib/i18n";
import type { MonthTotal } from "@/lib/logtime";
import { Duration, monthLabel } from "./ui";

export default function MonthChart({ months, locale, onActiveMonthChange }: {
  months: MonthTotal[]; locale: Locale; onActiveMonthChange?: (month: string | null) => void;
}) {
  const t = messages[locale];
  const tooltipId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const visibleMonths = months.slice(-12);
  const active = activeIndex === null ? null : visibleMonths[activeIndex];
  const maxHours = Math.max(1, ...visibleMonths.map(month => month.milliseconds / 3_600_000));
  const step = maxHours <= 4 ? 1 : maxHours <= 20 ? 5 : maxHours <= 100 ? 25 : maxHours <= 300 ? 50 : 100;
  const ceiling = Math.ceil(maxHours / step) * step;
  const number = new Intl.NumberFormat(intlLocales[locale], { maximumFractionDigits: 2 });

  useEffect(() => { onActiveMonthChange?.(active?.month ?? null); }, [active?.month, onActiveMonthChange]);
  useEffect(() => {
    if (activeIndex === null) return;
    function dismiss(event: KeyboardEvent) { if (event.key === "Escape") setActiveIndex(null); }
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setActiveIndex(null); }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => { document.removeEventListener("keydown", dismiss); document.removeEventListener("pointerdown", outside); };
  }, [activeIndex]);

  return <div className="month-chart" ref={root}
    onPointerLeave={event => { if (event.pointerType !== "touch" && !root.current?.querySelector(":focus-visible")) setActiveIndex(null); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActiveIndex(null); }}>
    <div className="chart-heading"><h3>{t.overview}</h3><span>{months.length > 12 ? t.latestTwelve : t.connectionTime}</span></div>
    <div className="chart-plot" data-dense={visibleMonths.length > 3}>
      <div className="chart-scale" aria-hidden="true">{[1, .75, .5, .25, 0].map(ratio => <span key={ratio}>{number.format(ceiling * ratio)} h</span>)}</div>
      <div className="chart-columns" style={{ "--column-count": Math.max(visibleMonths.length, 1), "--tooltip-left": `${((activeIndex ?? 0) + .5) / Math.max(visibleMonths.length, 1) * 100}%` } as CSSProperties}>
        <div className="chart-guides" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        {visibleMonths.map((month, index) => <button type="button" className="chart-column" key={month.month}
          aria-label={`${monthLabel(month.month, locale)}: ${Math.floor(month.minutes / 60)} h ${String(month.minutes % 60).padStart(2, "0")} min`}
          aria-describedby={activeIndex === index ? tooltipId : undefined}
          data-active={activeIndex === index} data-label={index % 3 === 0 || index === visibleMonths.length - 1}
          data-edge={index === 0 || index === visibleMonths.length - 1}
          onPointerEnter={event => { if (event.pointerType !== "touch") setActiveIndex(index); }}
          onFocus={() => setActiveIndex(index)} onClick={() => setActiveIndex(index)}
          onKeyDown={event => {
            const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 : event.key === "Home" ? 0 : event.key === "End" ? visibleMonths.length - 1 : null;
            if (next === null) return;
            event.preventDefault();
            root.current?.querySelectorAll<HTMLButtonElement>(".chart-column")[Math.max(0, Math.min(visibleMonths.length - 1, next))]?.focus();
          }}>
          <span className="chart-bar-space" aria-hidden="true"><span className="chart-bar" style={{ height: `${month.milliseconds / 3_600_000 / ceiling * 100}%` }} /></span>
          <span className="chart-month" aria-hidden="true">{new Intl.DateTimeFormat(intlLocales[locale], { month: "short", timeZone: "UTC" }).format(new Date(`${month.month}-01T12:00:00Z`))}</span>
          <span className="chart-year" aria-hidden="true">{index === 0 || month.month.endsWith("-01") ? month.month.slice(0, 4) : "\u00a0"}</span>
        </button>)}
        {active && <div className="chart-tooltip" role="tooltip" id={tooltipId}><span>{monthLabel(active.month, locale)}</span><Duration minutes={active.minutes} /></div>}
      </div>
    </div>
    <p className="chart-hint">{t.chartHint}</p>
  </div>;
}
