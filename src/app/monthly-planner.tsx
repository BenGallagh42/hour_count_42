"use client";

import { useEffect, useState } from "react";
import { messages, type ApiErrorCode, type Locale } from "@/lib/i18n";
import { currentMonth, isValidStartMonth, preferredTimeZone } from "@/lib/period";
import { adjacentMonth } from "@/lib/planner";
import { plannerCopy } from "@/lib/planner-copy";
import { readMonthPlan, readPlanBook, settingsForMonth, updatedMonth, type PlanBook, type PlanSettings } from "@/lib/planner-settings";
import type { ThemePreference } from "@/lib/theme";
import type { LogtimeResult } from "@/lib/user-search";
import PlanEditor from "./plan-editor";
import PlanSchedule from "./plan-schedule";
import SiteHeader from "./site-header";
import { Icon, monthLabel } from "./ui";

type Progress = { key: string } & (
  { minutes: number; asOf: string } | { error: ApiErrorCode }
);

function useRecordedMinutes(userId: number, timeZone: string, month: string, refresh: number) {
  const [result, setResult] = useState<Progress | null>(null);
  const key = JSON.stringify([userId, timeZone, month, refresh]);
  useEffect(() => {
    setResult(null);
    if (!month) return;
    const controller = new AbortController();
    async function load() {
      const query = new URLSearchParams({ timezone: timeZone, start: month });
      try {
        const response = await fetch(`/api/logtime?${query}`, { signal: controller.signal, cache: "no-store" });
        const body = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          const code = response.status === 401 ? "expired" : body?.code;
          setResult({ key, error: Object.hasOwn(messages.en.apiErrors, code) ? code : "load" });
          return;
        }
        const report: LogtimeResult = body;
        const row = report.months.find(item => item.month === month);
        if (report.user.id !== userId || report.timeZone !== timeZone || report.startMonth !== month ||
            !row || !Number.isSafeInteger(row.minutes) || row.minutes < 0 || !Number.isFinite(Date.parse(report.asOf))) {
          throw new Error("Invalid monthly logtime");
        }
        setResult({ key, minutes: row.minutes, asOf: report.asOf });
      } catch { if (!controller.signal.aborted) setResult({ key, error: "load" }); }
    }
    void load();
    return () => controller.abort();
  }, [key, month, timeZone, userId]);
  return result?.key === key ? result : null;
}

export default function MonthlyPlanner({ userId, login, locale, theme }: {
  userId: number; login: string; locale: Locale; theme: ThemePreference;
}) {
  const common = messages[locale], t = plannerCopy[locale];
  const storagePrefix = `logtime42_planner_v1_${userId}_`;
  const [book, setBook] = useState<PlanBook | null>(null);
  const [timeZone, setTimeZone] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const [selection, setSelection] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    try { setBook(readPlanBook(localStorage, storagePrefix)); }
    catch { setBook({}); }
    try {
      const viewed = sessionStorage.getItem(storagePrefix + "view");
      if (viewed && isValidStartMonth(viewed)) setSelection(viewed);
    } catch { /* A tab without storage opens on the current month. */ }
    setTimeZone(preferredTimeZone());
    function tick() { setNow(new Date()); }
    function sync(event: StorageEvent) {
      if (event.key === null) setBook({});
      if (event.key?.startsWith(storagePrefix)) {
        const month = event.key.slice(storagePrefix.length);
        if (!isValidStartMonth(month)) return;
        const plan = readMonthPlan(event.newValue);
        setBook(current => {
          const next = { ...current };
          if (plan) next[month] = plan;
          else delete next[month];
          return next;
        });
      }
      if (event.key === "logtime42_timezone" || event.key === null) setTimeZone(preferredTimeZone());
    }
    tick();
    const timer = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("storage", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("storage", sync);
    };
  }, [storagePrefix]);

  const current = now && timeZone ? currentMonth(timeZone, now) : "";
  const month = selection > current ? selection : current;
  const isCurrent = month === current;
  const progress = useRecordedMinutes(userId, timeZone, isCurrent ? current : "", refresh);
  const settings = book && month ? settingsForMonth(book, month) : null;
  const recorded = isCurrent ? progress && "minutes" in progress ? progress.minutes : null : 0;

  function chooseMonth(value: string) {
    const next = value > current ? value : "";
    setSelection(next);
    try { sessionStorage.setItem(storagePrefix + "view", next); } catch { /* The selection still works in memory. */ }
  }

  function save(settings: PlanSettings, future: boolean) {
    // One storage entry per account and month keeps independent edits in other tabs intact.
    const plan = updatedMonth(book?.[month], settings, future);
    setBook(current => ({ ...current, [month]: plan }));
    try { localStorage.setItem(storagePrefix + month, JSON.stringify(plan)); return true; }
    catch { return false; }
  }

  return <>
    <SiteHeader locale={locale} theme={theme} login={login} view="planner" />
    <main className="dashboard planner" id="main-content" tabIndex={-1}>
      <div className="dashboard-top">
        <div className="dashboard-heading"><h1>{common.plannerTab}</h1>
          <p className="plan-intro">{common.plannerIntro}</p>
        </div>
        {month && <div className="plan-period">
          {!isCurrent && <button className="text-button" onClick={() => chooseMonth("")}>{t.thisMonth}</button>}
          <div className="plan-month-nav" role="group" aria-label={common.month}>
            <button type="button" aria-label={t.previous} disabled={isCurrent} onClick={() => chooseMonth(adjacentMonth(month, -1))}><Icon name="back" /></button>
            <span aria-live="polite">{monthLabel(month, locale)}</span>
            <button type="button" aria-label={t.next} disabled={month === "9999-12"} onClick={() => chooseMonth(adjacentMonth(month, 1))}><Icon name="arrow" /></button>
          </div>
        </div>}
      </div>
      {settings && now ? <div className="plan-layout">
        <PlanEditor key={month} settings={settings} locale={locale} onSave={save} />
        {recorded !== null ? <PlanSchedule locale={locale} month={month} settings={settings} recorded={recorded} timeZone={timeZone} now={now}
          asOf={isCurrent && progress && "asOf" in progress ? progress.asOf : undefined} onRefresh={() => setRefresh(n => n + 1)} /> :
          progress && "error" in progress ? <div className="plan-placeholder error-panel" role="alert">
            <Icon name="info" /><h2>{common.errorTitle}</h2><p>{common.apiErrors[progress.error]}</p>
            {progress.error === "expired" ? <a className="primary-button" href="/api/auth/login?view=planner">{common.reconnect}</a> :
              <button className="secondary-button" onClick={() => setRefresh(n => n + 1)}>{common.retry}</button>}
          </div> : <p className="plan-placeholder" role="status">{common.fetching}</p>}
      </div> : <p role="status">{common.loading}</p>}
    </main>
  </>;
}
