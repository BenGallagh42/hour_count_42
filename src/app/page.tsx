import { cookies } from "next/headers";
import { getConfig, SESSION_COOKIE } from "@/lib/config";
import { readSession } from "@/lib/session";
import Dashboard from "./dashboard";
import LanguageSwitch from "./language-switch";
import { getLocale, LANGUAGE_COOKIE, messages } from "@/lib/i18n";
import { Duration, Icon, MonthChart } from "./ui";

const previewMonths = [
  { month: "2026-09", minutes: 7842, milliseconds: 470520000 },
  { month: "2026-10", minutes: 9457, milliseconds: 567420000 },
  { month: "2026-11", minutes: 6154, milliseconds: 369240000 },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const cookieStore = await cookies();
  const locale = getLocale(cookieStore.get(LANGUAGE_COOKIE)?.value);
  const t = messages[locale];
  let configured = true;
  let session = null;
  try {
    const config = getConfig();
    session = await readSession(cookieStore.get(SESSION_COOKIE)?.value, config.sessionSecret);
  } catch { configured = false; }
  const { error } = await searchParams;
  const authError = error && Object.hasOwn(t.authErrors, error) ? t.authErrors[error as keyof typeof t.authErrors] : null;
  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">{t.skip}</a>
      <header className="header">
        <a className="brand" href="/" aria-label={t.home}><span className="brand-number">42</span><span className="brand-word">logtime<span className="brand-period">.</span></span></a>
        <div className="header-actions"><LanguageSwitch locale={locale} />{session && <form action="/api/auth/logout" method="post"><button className="text-button logout-button" type="submit"><Icon name="logout" /><span>{t.logout}</span></button></form>}</div>
      </header>
      <main id="main-content" tabIndex={-1}>
      {session ? <Dashboard login={session.login} locale={locale} /> : (
        <section className="login-panel">
          <div className="login-heading">
            <h1>{t.headline}<br />{t.headlineSecond}</h1>
            <div className="login-action">
              <p className="intro">{t.intro} {t.introSecond}</p>
              {authError && <p className="notice" role="alert">{authError}</p>}
              {configured ? <a className="primary-button login-button" href="/api/auth/login">{t.login}<Icon name="arrow" /></a> : <p className="notice" role="status">{t.notConfigured}</p>}
              <p className="login-note">{t.loginNote}</p>
            </div>
          </div>
          <section className="preview" aria-label={t.preview}>
            <div className="preview-heading"><h2>{t.preview}</h2><span className="sample-label">{t.sampleData}</span></div>
            <div className="preview-sheet">
              <div className="preview-total"><span className="data-label">{t.totalLabel}</span><Duration minutes={23453} large /><p>{t.previewPeriod}</p><span className="preview-caption">{t.previewNote}</span></div>
              <MonthChart months={previewMonths} locale={locale} />
            </div>
          </section>
        </section>
      )}
      </main>
      <footer className="footer"><span>{t.madeFor}</span><span>{t.disclaimer}</span></footer>
    </div>
  );
}
