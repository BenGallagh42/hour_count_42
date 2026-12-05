"use client";

import { useEffect, useState } from "react";
import { normalizeLogin, type LogtimeResult } from "@/lib/user-search";
import { intlLocales, messages, type ApiErrorCode, type Locale } from "@/lib/i18n";
import { sliceFrom } from "@/lib/logtime";
import { currentMonth, isValidStartMonth, MIN_MONTH, preferredTimeZone, START_MONTH } from "@/lib/period";
import { settingsForMonth, updatedMonth } from "@/lib/planner-settings";
import { applyRequirements, CARRY_OVER_START } from "@/lib/requirements";
import type { ThemePreference } from "@/lib/theme";

import { Icon } from "./ui";
import SiteHeader from "./site-header";
import LogtimeReport, { type Requirements } from "./logtime-report";
import { usePlanBook } from "./use-plan-book";

export default function Dashboard({ userId, login, locale, theme }: { userId: number; login: string; locale: Locale; theme: ThemePreference }) {
  const t = messages[locale];
  const [targetLogin, setTargetLogin] = useState(login);
  const [searchInput, setSearchInput] = useState("");
  const [searchError, setSearchError] = useState(false);
  const isOwnLogtime = targetLogin === login;
  const [timeZone, setTimeZone] = useState("");
  const [zones, setZones] = useState<string[]>([]);
  const [startMonth, setStartMonth] = useState(START_MONTH);
  const [data, setData] = useState<LogtimeResult | null>(null);
  const [error, setError] = useState<ApiErrorCode | null>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const { book, saveMonth } = usePlanBook(userId);
  // Carry-over needs every month since it started, even when a later month is shown.
  const requestStart = isOwnLogtime && startMonth > CARRY_OVER_START ? CARRY_OVER_START : startMonth;
  const latestMonth = timeZone ? currentMonth(timeZone) : START_MONTH;
  const latestYear = Number(latestMonth.slice(0, 4));
  const years = Array.from({ length: latestYear - Number(MIN_MONTH.slice(0, 4)) + 1 }, (_, index) => String(latestYear - index));

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const selected = preferredTimeZone();
    const maximum = currentMonth(selected);
    let preferredStart = START_MONTH > maximum ? maximum : START_MONTH;
    try {
      const stored = localStorage.getItem("logtime42_start_month");
      if (stored && isValidStartMonth(stored, maximum)) preferredStart = stored;
    } catch { /* Storage is optional. */ }
    setStartMonth(preferredStart);
    setZones([...new Set(["UTC", detected, selected, ...Intl.supportedValuesOf("timeZone")])].sort());
    setTimeZone(selected);
  }, []);

  useEffect(() => {
    if (!timeZone) return;
    const controller = new AbortController();
    setLoading(true); setError(null); setExpired(false); setData(null);
    const query = new URLSearchParams({ timezone: timeZone, start: requestStart });
    if (targetLogin !== login) query.set("login", targetLogin);
    fetch(`/api/logtime?${query}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setExpired(response.status === 401);
          setError(typeof result.code === "string" && Object.hasOwn(messages.en.apiErrors, result.code) ? result.code as ApiErrorCode : "load");
        } else if (result.user?.login === targetLogin) setData(result);
        else setError("load");
      })
      .catch(() => { if (!controller.signal.aborted) setError("load"); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [timeZone, requestStart, targetLogin, login, refresh]);

  function searchUser() {
    const normalized = normalizeLogin(searchInput);
    if (!normalized) { setSearchError(true); return; }
    setSearchError(false);
    setSearchInput(normalized);
    setData(null); setError(null); setLoading(true);
    setTargetLogin(normalized);
    setRefresh(n => n + 1);
  }

  function showOwnLogtime() {
    setSearchInput(""); setSearchError(false);
    setData(null); setError(null); setLoading(true);
    setTargetLogin(login);
  }

  function changeStartMonth(value: string) {
    const selected = value > latestMonth ? latestMonth : value;
    setStartMonth(selected);
    try { localStorage.setItem("logtime42_start_month", selected); } catch { /* Storage is optional. */ }
  }

  function changeTimeZone(value: string) {
    setTimeZone(value);
    const maximum = currentMonth(value);
    if (startMonth > maximum) changeStartMonth(maximum);
    try { localStorage.setItem("logtime42_timezone", value); } catch { /* Storage is optional. */ }
  }

  const result = data && data.user.login === targetLogin && data.startMonth === requestStart && data.timeZone === timeZone ? data : null;
  // Required hours are personal: they appear only on your own logtime, from the first month the app tracks.
  const requirements: Requirements | undefined = result && isOwnLogtime && book ? {
    byMonth: Object.fromEntries(applyRequirements(result.months.filter(month => month.month >= START_MONTH), month => settingsForMonth(book, month).targetMinutes,
      currentMonth(result.timeZone, new Date(result.asOf))).map(item => [item.month, item])),
    save: (month, targetMinutes) => saveMonth(month, updatedMonth(book[month], { ...settingsForMonth(book, month), targetMinutes }, false)),
  } : undefined;
  return <>
    <SiteHeader locale={locale} theme={theme} login={login} search={
      <form className="user-search" role="search" onSubmit={event => { event.preventDefault(); searchUser(); }}>
        <label className="sr-only" htmlFor="user-login">{t.searchLabel}</label>
        <div className="search-controls"><Icon name="search" />
          <input id="user-login" type="search" value={searchInput} onChange={event => { setSearchInput(event.target.value); setSearchError(false); }}
            placeholder={t.searchPlaceholder} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={65} required
            aria-invalid={searchError} aria-describedby={searchError ? "search-error" : "search-hint"} />
          <button className="search-button" type="submit" disabled={!timeZone || !searchInput.trim()} aria-label={t.search}><Icon name="arrow" /></button>
        </div>
        {searchError ? <p id="search-error" className="search-error" role="alert">{t.apiErrors.login}</p> : <p id="search-hint" className="sr-only">{t.searchHint}</p>}
      </form>
    } />
    <main id="main-content" tabIndex={-1}>
      <section className="dashboard">
        <div className="dashboard-top">
          <div className="dashboard-heading"><h1>{isOwnLogtime ? t.dashboard : t.otherDashboard}</h1><div className="identity"><p className="account">@{targetLogin}</p>{!isOwnLogtime && <span className="identity-label">{t.otherAccount}</span>}</div></div>
          <div className="filter-bar">
            <fieldset className="period-field" disabled={!timeZone} aria-describedby="period-hint">
              <legend className="sr-only">{t.startPeriod}</legend><span className="period-label" aria-hidden="true">{t.startPeriod}</span>
              <div className="period-selects"><Icon name="calendar" />
                <div><label className="sr-only" htmlFor="start-month">{t.startMonth}</label><select id="start-month" value={startMonth.slice(5)} onChange={event => changeStartMonth(`${startMonth.slice(0, 4)}-${event.target.value}`)}>
                  {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map(month => <option key={month} value={month} disabled={`${startMonth.slice(0, 4)}-${month}` > latestMonth}>{new Intl.DateTimeFormat(intlLocales[locale], { month: "long", timeZone: "UTC" }).format(new Date(`2000-${month}-01T12:00:00Z`))}</option>)}
                </select></div>
                <div><label className="sr-only" htmlFor="start-year">{t.startYear}</label><select id="start-year" value={startMonth.slice(0, 4)} onChange={event => changeStartMonth(`${event.target.value}-${startMonth.slice(5)}`)}>{years.map(year => <option key={year} value={year}>{year}</option>)}</select></div>
              </div>
              <p id="period-hint" className="sr-only">{t.periodHint}</p>
            </fieldset><span className="period-end"><Icon name="arrow" />{t.periodEnd}</span>
          </div>
        </div>
        {!isOwnLogtime && <div className="search-account"><p>{t.signedInAs} @{login}</p><button className="text-button" type="button" onClick={showOwnLogtime}><Icon name="back" />{t.myLogtime}</button></div>}
        <div className="data-sheet">
          <div className="results" aria-busy={loading}>
            {loading && <div className="loading-panel">
              <div className="loading-summary" aria-hidden="true"><div className="skeleton-copy"><span /><span /><span /></div><div className="skeleton-chart"><span /><span /><span /><span /><span /></div></div>
              <div className="loading-status" role="status"><span className="spinner" aria-hidden="true" /><div><p>{t.fetching}</p><span>{t.fetchingFor} @{targetLogin}. {t.loadingHint}</span></div></div>
            </div>}
            {error && <div className="error-panel" role="alert"><Icon name="info" /><h2>{t.errorTitle}</h2><p>{t.apiErrors[error]}</p>{expired ? <a className="primary-button" href="/api/auth/login">{t.reconnect}<Icon name="arrow" /></a> : <button className="secondary-button" onClick={() => setRefresh(n => n + 1)}><Icon name="refresh" />{t.retry}</button>}</div>}
            {result && !loading && <LogtimeReport result={sliceFrom(result, startMonth)} requirements={requirements} locale={locale} onRefresh={() => setRefresh(n => n + 1)} />}
          </div>
          <div className="timezone-row"><div className="timezone-field"><label htmlFor="timezone"><Icon name="globe" /><span className="sr-only">{t.timezone}</span></label><select id="timezone" value={timeZone} onChange={event => changeTimeZone(event.target.value)} disabled={!timeZone}>{!timeZone && <option>{t.loading}</option>}{zones.map(zone => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select></div><p>{t.timezoneHint}</p></div>
        </div>
        {result && !loading && <div className="result-footer">
          <p className="updated">{t.updated} <time dateTime={result.asOf}>{new Intl.DateTimeFormat(intlLocales[locale], { dateStyle: "short", timeStyle: "short", timeZone }).format(new Date(result.asOf))}</time>{result.hasActiveSession && <span>{t.activeIncluded}</span>}</p>
          <details className="calculation-note"><summary><Icon name="info" />{t.calculationTitle}<Icon name="chevron" /></summary><div><p>{t.calculationFirst}</p><p>{t.calculationSecond}</p><p>{t.calculationTotal}</p></div></details>
        </div>}
      </section>
    </main>
  </>;
}
