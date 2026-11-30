"use client";

import { useEffect, useState } from "react";
import { normalizeLogin, type LogtimeResult } from "@/lib/user-search";
import { intlLocales, messages, type ApiErrorCode, type Locale } from "@/lib/i18n";
import { currentMonth, isValidStartMonth, MIN_MONTH, START_MONTH } from "@/lib/period";

const monthLabel = (month: string, locale: Locale) => new Intl.DateTimeFormat(intlLocales[locale], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));

export default function Dashboard({ login, locale }: { login: string; locale: Locale }) {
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
  const latestMonth = timeZone ? currentMonth(timeZone) : START_MONTH;
  const latestYear = Number(latestMonth.slice(0, 4));
  const years = Array.from({ length: latestYear - Number(MIN_MONTH.slice(0, 4)) + 1 }, (_, index) => String(latestYear - index));

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    let selected = detected;
    try { selected = localStorage.getItem("logtime42_timezone") || detected; new Intl.DateTimeFormat("fr", { timeZone: selected }); }
    catch { selected = detected; }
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
    const query = new URLSearchParams({ timezone: timeZone, start: startMonth });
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
  }, [timeZone, startMonth, targetLogin, login, refresh]);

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

  return (
    <section className="dashboard">
      <div className="dashboard-heading"><div><p className="account">@{targetLogin}</p><h1>{isOwnLogtime ? t.dashboard : t.otherDashboard}</h1><p className="subtitle">{t.since}</p></div><button className="secondary-button" disabled={loading} onClick={() => setRefresh(n => n + 1)}>{t.refresh}</button></div>
      <form className="user-search" onSubmit={event => { event.preventDefault(); searchUser(); }}>
        <label htmlFor="user-login">{t.searchLabel}</label>
        <div className="search-controls"><input id="user-login" type="text" value={searchInput} onChange={event => { setSearchInput(event.target.value); setSearchError(false); }}
          placeholder="login42" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={65} required
          aria-invalid={searchError} aria-describedby={searchError ? "search-error" : "search-hint"} />
          <button className="secondary-button" type="submit" disabled={!timeZone || !searchInput.trim()}>{t.search}</button></div>
        {searchError ? <p id="search-error" className="search-error" role="alert">{t.apiErrors.login}</p> : <p id="search-hint">{t.searchHint}</p>}
        {!isOwnLogtime && <div className="search-account"><p>{t.signedInAs} @{login}</p><button className="text-button" type="button" onClick={showOwnLogtime}>{t.myLogtime}</button></div>}
      </form>
      <fieldset className="period-field" disabled={!timeZone} aria-describedby="period-hint">
        <legend>{t.startPeriod}</legend>
        <div className="period-selects">
          <div><label className="sr-only" htmlFor="start-month">{t.startMonth}</label><select id="start-month" value={startMonth.slice(5)} onChange={event => changeStartMonth(`${startMonth.slice(0, 4)}-${event.target.value}`)}>
            {Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map(month => <option key={month} value={month} disabled={`${startMonth.slice(0, 4)}-${month}` > latestMonth}>{new Intl.DateTimeFormat(intlLocales[locale], { month: "long", timeZone: "UTC" }).format(new Date(`2000-${month}-01T12:00:00Z`))}</option>)}
          </select></div>
          <div><label className="sr-only" htmlFor="start-year">{t.startYear}</label><select id="start-year" value={startMonth.slice(0, 4)} onChange={event => changeStartMonth(`${event.target.value}-${startMonth.slice(5)}`)}>{years.map(year => <option key={year} value={year}>{year}</option>)}</select></div>
        </div>
        <p id="period-hint">{t.periodHint}</p>
      </fieldset>
      <div className="timezone-field"><label htmlFor="timezone">{t.timezone}</label><select id="timezone" value={timeZone} onChange={event => changeTimeZone(event.target.value)} disabled={!timeZone}>{!timeZone && <option>{t.loading}</option>}{zones.map(zone => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select></div>
      {loading && <div className="loading-panel" role="status"><span className="spinner" aria-hidden="true" />{t.fetching}</div>}
      {error && <div className="notice" role="alert"><p>{t.apiErrors[error]}</p>{expired ? <a className="primary-button" href="/api/auth/login">{t.reconnect}</a> : <button className="secondary-button" onClick={() => setRefresh(n => n + 1)}>{t.retry}</button>}</div>}
      {data && data.user.login === targetLogin && data.startMonth === startMonth && data.timeZone === timeZone && <>
        <section className="total-card" aria-label={t.total}>
          <div><h2>{t.total}</h2><p>{monthLabel(data.startMonth, locale)} → {t.today}</p></div>
          <p className="duration total-duration">{Math.floor(data.totalMinutes / 60)}<span> h </span>{String(data.totalMinutes % 60).padStart(2, "0")}<span> min</span></p>
        </section>
        <div className="month-list"><table><caption className="sr-only">{t.tableCaption}</caption><thead><tr><th scope="col">{t.month}</th><th scope="col">{t.connectionTime}</th></tr></thead><tbody>{data.months.map((month, index) => <tr key={month.month}><th scope="row"><span className="month-name">{monthLabel(month.month, locale)}</span>{index === data.months.length - 1 && <span className="current-month">{t.currentMonth}</span>}</th><td className="duration">{Math.floor(month.minutes / 60)}<span> h </span>{String(month.minutes % 60).padStart(2, "0")}<span> min</span></td></tr>)}</tbody></table>{data.months.length === 0 && <p className="empty">{t.empty}</p>}</div>
        <p className="updated">{t.updated} {new Intl.DateTimeFormat(intlLocales[locale], { dateStyle: "short", timeStyle: "short", timeZone }).format(new Date(data.asOf))}{data.hasActiveSession && t.activeIncluded}</p>
        <details className="calculation-note"><summary>{t.calculationTitle}</summary><p>{t.calculationFirst}</p><p>{t.calculationSecond}</p><p>{t.calculationTotal}</p></details>
      </>}
    </section>
  );
}
