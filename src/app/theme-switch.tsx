"use client";

import { useId, useState } from "react";
import { messages, type Locale } from "@/lib/i18n";
import { getTheme, THEME_COOKIE, type ThemePreference } from "@/lib/theme";
import { Icon } from "./ui";

export default function ThemeSwitch({ locale, initialTheme }: { locale: Locale; initialTheme: ThemePreference }) {
  const t = messages[locale];
  const id = useId();
  const [theme, setTheme] = useState(initialTheme);

  function changeTheme(value: string) {
    const selected = getTheme(value);
    document.documentElement.dataset.theme = selected;
    document.cookie = `${THEME_COOKIE}=${selected}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setTheme(selected);
  }

  return <div className="theme-switch">
    <label className="sr-only" htmlFor={id}>{t.appearance}</label>
    <Icon name={theme === "system" ? "monitor" : theme === "dark" ? "moon" : "sun"} />
    <select id={id} value={theme} onChange={event => changeTheme(event.target.value)} title={`${t.appearance}: ${t.themeNames[theme]}`}>
      {(["system", "light", "dark"] as const).map(value => <option value={value} key={value}>{t.themeNames[value]}</option>)}
    </select>
  </div>;
}
