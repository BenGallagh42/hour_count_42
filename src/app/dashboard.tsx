"use client";

import { useEffect, useState } from "react";
import type { Logtime } from "@/lib/logtime";

const monthLabel = (month: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));

export default function Dashboard({ login }: { login: string }) {
  const [timeZone, setTimeZone] = useState("");
  const [zones, setZones] = useState<string[]>([]);
  const [data, setData] = useState<Logtime | null>(null);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    let selected = detected;
    try { selected = localStorage.getItem("logtime42_timezone") || detected; new Intl.DateTimeFormat("fr", { timeZone: selected }); }
    catch { selected = detected; }
    setZones([...new Set(["UTC", detected, selected, ...Intl.supportedValuesOf("timeZone")])].sort());
    setTimeZone(selected);
  }, []);

  useEffect(() => {
    if (!timeZone) return;
    const controller = new AbortController();
    setLoading(true); setError(""); setExpired(false); setData(null);
    fetch(`/api/logtime?timezone=${encodeURIComponent(timeZone)}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) { setExpired(response.status === 401); throw new Error(result.error || "Impossible de charger tes heures."); }
        if (!controller.signal.aborted) setData(result);
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Impossible de charger tes heures."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [timeZone, refresh]);

  function changeTimeZone(value: string) {
    setTimeZone(value);
    try { localStorage.setItem("logtime42_timezone", value); } catch { /* Storage is optional. */ }
  }

  return (
    <section className="dashboard">
      <div className="dashboard-heading"><div><p className="account">@{login}</p><h1>Ton logtime</h1><p className="subtitle">Depuis septembre 2026</p></div><button className="secondary-button" disabled={loading} onClick={() => setRefresh(n => n + 1)}>Actualiser</button></div>
      <div className="timezone-field"><label htmlFor="timezone">Fuseau du calcul</label><select id="timezone" value={timeZone} onChange={event => changeTimeZone(event.target.value)} disabled={!timeZone}>{!timeZone && <option>Chargement…</option>}{zones.map(zone => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select></div>
      {loading && <div className="loading-panel" role="status"><span className="spinner" aria-hidden="true" />Récupération de tes connexions auprès de 42…</div>}
      {error && <div className="notice" role="alert"><p>{error}</p>{expired ? <a className="primary-button" href="/api/auth/login">Se reconnecter avec 42</a> : <button className="secondary-button" onClick={() => setRefresh(n => n + 1)}>Réessayer</button>}</div>}
      {data && <>
        <div className="month-list"><table><caption className="sr-only">Temps de connexion mensuel en heures et minutes</caption><thead><tr><th scope="col">Mois</th><th scope="col">Temps de connexion</th></tr></thead><tbody>{data.months.map((month, index) => <tr key={month.month}><th scope="row"><span className="month-name">{monthLabel(month.month)}</span>{index === data.months.length - 1 && <span className="current-month">En cours</span>}</th><td className="duration">{Math.floor(month.minutes / 60)}<span> h </span>{String(month.minutes % 60).padStart(2, "0")}<span> min</span></td></tr>)}</tbody></table>{data.months.length === 0 && <p className="empty">Le suivi commence le 1er septembre 2026.</p>}</div>
        <p className="updated">Calculé le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone }).format(new Date(data.asOf))}{data.hasActiveSession && " · Connexion en cours incluse"}</p>
        <details className="calculation-note"><summary>Comment c’est calculé ?</summary><p>Les durées des connexions aux postes 42 sont additionnées, puis affichées en minutes complètes. Une session à cheval sur deux mois est répartie selon le fuseau choisi. Les sessions qui se chevauchent ne sont comptées qu’une fois.</p><p>Une connexion en cours est comptée jusqu’à la dernière actualisation. Les résultats dépendent de l’historique fourni par 42. Choisis le fuseau de ton campus pour retrouver ses mois calendaires.</p></details>
      </>}
    </section>
  );
}
