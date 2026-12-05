import type { ReactNode } from "react";
import Link from "next/link";
import { messages, type Locale } from "@/lib/i18n";
import LanguageSwitch from "./language-switch";
import ThemeSwitch from "./theme-switch";
import type { ThemePreference } from "@/lib/theme";
import { Icon } from "./ui";

export default function SiteHeader({ locale, theme, login, search, view = "report" }: { locale: Locale; theme: ThemePreference; login?: string; search?: ReactNode; view?: "report" | "planner" }) {
  const t = messages[locale];
  return <header className="header"><div className="header-inner">
    <a className="brand" href="/" aria-label={t.home}><span className="brand-number">42</span><span className="brand-word">logtime</span></a>
    {login && <nav className="workspace-nav" aria-label={t.workspace}>
      <Link href="/" prefetch={false} aria-current={view === "report" ? "page" : undefined}><Icon name="chart" />{t.reportTab}</Link>
      <Link href="/?view=planner" prefetch={false} aria-current={view === "planner" ? "page" : undefined}><Icon name="calendar" />{t.plannerTab}</Link>
    </nav>}
    {search}
    <div className="header-actions">
      <ThemeSwitch locale={locale} initialTheme={theme} />
      <LanguageSwitch locale={locale} />
      {login && <>
        <span className="header-account" title={login}><span className="avatar" aria-hidden="true">{login.slice(0, 1)}</span><span>{login}</span></span>
        <form action="/api/auth/logout" method="post"><button className="text-button logout-button" type="submit" aria-label={t.logout} title={t.logout}><Icon name="logout" /></button></form>
      </>}
    </div>
  </div></header>;
}
