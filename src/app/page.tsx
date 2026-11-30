import { cookies } from "next/headers";
import { getConfig, SESSION_COOKIE } from "@/lib/config";
import { readSession } from "@/lib/session";
import Dashboard from "./dashboard";
import LanguageSwitch from "./language-switch";
import { getLocale, LANGUAGE_COOKIE, messages } from "@/lib/i18n";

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
    <main className="shell">
      <header className="header">
        <a className="brand" href="/" aria-label={t.home}><span className="brand-number">42</span><span className="brand-divider" />logtime</a>
        <div className="header-actions"><LanguageSwitch locale={locale} />{session && <form action="/api/auth/logout" method="post"><button className="text-button" type="submit">{t.logout}</button></form>}</div>
      </header>
      {session ? <Dashboard login={session.login} locale={locale} /> : (
        <section className="login-panel">
          <div className="clock-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="12" /><path d="M16 9v7l5 3" /></svg></div>
          <h1>{t.headline}<br />{t.headlineSecond}</h1>
          <p className="intro">{t.intro}<br className="desktop-break" /> {t.introSecond}</p>
          {authError && <p className="notice" role="alert">{authError}</p>}
          {configured ? <a className="primary-button login-button" href="/api/auth/login">{t.login}</a> : <p className="notice" role="status">{t.notConfigured}</p>}
          <p className="login-note">{t.loginNote}</p>
        </section>
      )}
      <footer className="footer"><span>{t.footer}</span><span>{t.disclaimer}</span></footer>
    </main>
  );
}
